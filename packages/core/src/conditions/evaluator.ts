/**
 * ConditionEvaluator
 * Centralized condition evaluation engine
 * Manages registered conditions and evaluates them at runtime
 */

import type {
  ConditionHandler,
  ConditionResult,
  ConditionDefinition,
  AppliedCondition,
} from '@/types/condition';
import { conditionPassed, conditionFailed } from '@/types/condition';

/**
 * Result of evaluating multiple conditions
 */
export interface ConditionEvaluationResult {
  /** Whether all conditions passed */
  passed: boolean;

  /** Reason for failure (if any) */
  reason?: string;

  /** The condition that failed (if any) */
  failedCondition?: string;

  /** All individual condition results */
  results: Map<string, ConditionResult>;
}

/**
 * ConditionEvaluator class
 * Manages registration and evaluation of permission conditions
 */
export class ConditionEvaluator {
  /** Registered condition handlers */
  private handlers: Map<string, ConditionHandler> = new Map();

  /** Condition definitions for metadata */
  private definitions: Map<string, ConditionDefinition> = new Map();

  /**
   * Register a condition handler
   * @param key - Unique condition key
   * @param handler - Handler function to evaluate the condition
   */
  register(key: string, handler: ConditionHandler): void {
    this.handlers.set(key, handler);
  }

  /**
   * Register a full condition definition (including handler)
   * @param definition - Complete condition definition
   */
  registerDefinition(definition: ConditionDefinition): void {
    this.handlers.set(definition.key, definition.handler);
    this.definitions.set(definition.key, definition);
  }

  /**
   * Register multiple condition definitions at once
   * @param definitions - Array of condition definitions
   */
  registerMany(definitions: ConditionDefinition[]): void {
    for (const definition of definitions) {
      this.registerDefinition(definition);
    }
  }

  /**
   * Unregister a condition handler
   * @param key - Condition key to remove
   */
  unregister(key: string): void {
    this.handlers.delete(key);
    this.definitions.delete(key);
  }

  /**
   * Check if a condition is registered
   * @param key - Condition key to check
   */
  has(key: string): boolean {
    return this.handlers.has(key);
  }

  /**
   * Get a condition definition by key
   * @param key - Condition key
   */
  getDefinition(key: string): ConditionDefinition | undefined {
    return this.definitions.get(key);
  }

  /**
   * Evaluate a single condition
   * @param conditionKey - Key of the condition to evaluate
   * @param context - Context data for evaluation
   * @param params - Optional parameters for the condition
   */
  async evaluate(
    conditionKey: string,
    context: Record<string, unknown>,
    params?: Record<string, unknown>
  ): Promise<ConditionResult> {
    const handler = this.handlers.get(conditionKey);

    if (!handler) {
      console.warn(`[FlexAuth] Condition handler not found: ${conditionKey}`);
      // Default to pass if handler not found (graceful degradation)
      return conditionPassed();
    }

    try {
      const result = await handler(context, params);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error(
        `[FlexAuth] Condition evaluation error (${conditionKey}):`,
        error
      );
      return conditionFailed(`Condition evaluation failed: ${message}`);
    }
  }

  /**
   * Evaluate multiple conditions
   * All conditions must pass for the result to be true
   * @param conditions - Array of applied conditions to evaluate
   * @param context - Context data for evaluation
   */
  async evaluateAll(
    conditions: AppliedCondition[],
    context: Record<string, unknown>
  ): Promise<ConditionEvaluationResult> {
    const results = new Map<string, ConditionResult>();

    // If no conditions, pass by default
    if (conditions.length === 0) {
      return {
        passed: true,
        results,
      };
    }

    // Evaluate all conditions
    for (const condition of conditions) {
      const result = await this.evaluate(
        condition.conditionKey,
        context,
        condition.params as Record<string, unknown> | undefined
      );

      results.set(condition.conditionKey, result);

      // Short-circuit on first failure
      if (!result.passed) {
        return {
          passed: false,
          reason: result.reason,
          failedCondition: condition.conditionKey,
          results,
        };
      }
    }

    return {
      passed: true,
      results,
    };
  }

  /**
   * Evaluate multiple conditions in parallel
   * Use when conditions are independent and can be evaluated concurrently
   * @param conditions - Array of applied conditions to evaluate
   * @param context - Context data for evaluation
   */
  async evaluateAllParallel(
    conditions: AppliedCondition[],
    context: Record<string, unknown>
  ): Promise<ConditionEvaluationResult> {
    const results = new Map<string, ConditionResult>();

    // If no conditions, pass by default
    if (conditions.length === 0) {
      return {
        passed: true,
        results,
      };
    }

    // Evaluate all conditions in parallel
    const evaluations = await Promise.all(
      conditions.map(async (condition) => ({
        key: condition.conditionKey,
        result: await this.evaluate(
          condition.conditionKey,
          context,
          condition.params as Record<string, unknown> | undefined
        ),
      }))
    );

    // Collect results
    let firstFailure: { key: string; result: ConditionResult } | null = null;

    for (const { key, result } of evaluations) {
      results.set(key, result);

      if (!result.passed && !firstFailure) {
        firstFailure = { key, result };
      }
    }

    if (firstFailure) {
      return {
        passed: false,
        reason: firstFailure.result.reason,
        failedCondition: firstFailure.key,
        results,
      };
    }

    return {
      passed: true,
      results,
    };
  }

  /**
   * Get all registered condition keys
   */
  getRegisteredConditions(): string[] {
    return Array.from(this.handlers.keys());
  }

  /**
   * Get all registered condition definitions
   */
  getRegisteredDefinitions(): ConditionDefinition[] {
    return Array.from(this.definitions.values());
  }

  /**
   * Clear all registered conditions
   */
  clear(): void {
    this.handlers.clear();
    this.definitions.clear();
  }

  /**
   * Get the number of registered conditions
   */
  get size(): number {
    return this.handlers.size;
  }
}

/**
 * Create a new ConditionEvaluator instance
 * Factory function for convenience
 */
export function createConditionEvaluator(): ConditionEvaluator {
  return new ConditionEvaluator();
}
