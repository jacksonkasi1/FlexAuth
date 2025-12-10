/**
 * Condition represents a contextual constraint for permission checks
 * Examples: approval_required, own_records, same_department, business_hours
 */

/**
 * Result of a condition evaluation
 */
export interface ConditionResult {
  /** Whether the condition passed */
  passed: boolean;

  /** Optional reason message (typically for failures) */
  reason?: string;
}

/**
 * Condition handler function signature
 * Called at runtime to evaluate if condition is met
 */
export type ConditionHandler = (
  context: Record<string, unknown>,
  params?: Record<string, unknown>
) => ConditionResult | Promise<ConditionResult>;

/**
 * Condition definition - developer-defined at configuration time
 */
export interface ConditionDefinition {
  /** Unique key for the condition (e.g., 'approval_required') */
  key: string;

  /** Human-readable display name */
  displayName: string;

  /** Optional description */
  description?: string;

  /** The handler function that evaluates the condition */
  handler: ConditionHandler;

  /** JSON schema for parameters this condition accepts */
  paramsSchema?: Record<string, unknown>;

  /** Whether the condition is currently active */
  isActive?: boolean;
}

/**
 * Condition stored in database
 */
export interface Condition {
  id: string;
  key: string;
  displayName: string;
  description: string | null;
  handler: string;
  paramsSchema: Record<string, unknown> | null;
  isActive: boolean;
  createdAt: Date;
}

/**
 * Applied condition - used when assigning conditions to permissions
 */
export interface AppliedCondition {
  /** The condition key */
  conditionKey: string;

  /** Optional parameters for the condition */
  params?: Record<string, unknown>;
}

/**
 * Create a condition definition with defaults
 */
export function createConditionDefinition(
  key: string,
  displayName: string,
  handler: ConditionHandler,
  options?: Partial<Omit<ConditionDefinition, 'key' | 'displayName' | 'handler'>>
): ConditionDefinition {
  return {
    key,
    displayName,
    handler,
    description: options?.description,
    paramsSchema: options?.paramsSchema,
    isActive: options?.isActive ?? true,
  };
}

/**
 * Validate condition key format
 * Must be lowercase, alphanumeric with underscores, no spaces
 */
export function isValidConditionKey(key: string): boolean {
  return /^[a-z][a-z0-9_]*$/.test(key);
}

/**
 * Check if value is a valid ConditionDefinition
 */
export function isConditionDefinition(value: unknown): value is ConditionDefinition {
  return (
    typeof value === 'object' &&
    value !== null &&
    'key' in value &&
    typeof (value as ConditionDefinition).key === 'string' &&
    'displayName' in value &&
    typeof (value as ConditionDefinition).displayName === 'string' &&
    'handler' in value &&
    typeof (value as ConditionDefinition).handler === 'function'
  );
}

/**
 * Check if value is a valid AppliedCondition
 */
export function isAppliedCondition(value: unknown): value is AppliedCondition {
  return (
    typeof value === 'object' &&
    value !== null &&
    'conditionKey' in value &&
    typeof (value as AppliedCondition).conditionKey === 'string'
  );
}

/**
 * Create a passed condition result
 */
export function conditionPassed(): ConditionResult {
  return { passed: true };
}

/**
 * Create a failed condition result with reason
 */
export function conditionFailed(reason: string): ConditionResult {
  return { passed: false, reason };
}
