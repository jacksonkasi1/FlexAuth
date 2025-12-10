/**
 * Approval Required Condition
 * Requires resource to be approved before action can be performed
 */

import type { ConditionHandler, ConditionResult } from '@/types/condition';
import { conditionPassed, conditionFailed } from '@/types/condition';

/**
 * Approval checker function type
 * Implement this function to check if a resource is approved
 */
export type ApprovalChecker = (
  resourceId: string
) => Promise<boolean> | boolean;

/**
 * Context required for approval_required condition
 */
export interface ApprovalRequiredContext {
  /** The resource ID to check approval for */
  resourceId?: string;

  /** Function to check if resource is approved */
  approvalChecker?: ApprovalChecker;
}

/**
 * Approval required condition handler
 * Checks if the resource has been approved before allowing the action
 *
 * @example
 * // In your route handler, pass the approval checker in context:
 * const allowed = await flexAuth.can(userId, 'share', 'document', {
 *   resourceId: docId,
 *   approvalChecker: async (id) => {
 *     const doc = await getDocument(id);
 *     return doc.status === 'approved';
 *   }
 * });
 */
export const approvalRequiredHandler: ConditionHandler = async (
  context: Record<string, unknown>
): Promise<ConditionResult> => {
  const { resourceId, approvalChecker } = context as ApprovalRequiredContext;

  // If no resource ID, condition passes (nothing to check)
  if (!resourceId) {
    return conditionPassed();
  }

  // If no approval checker provided, fail with helpful message
  if (!approvalChecker) {
    return conditionFailed(
      'Approval check not configured. Please provide an approvalChecker function in the context.'
    );
  }

  try {
    const isApproved = await approvalChecker(resourceId);

    if (isApproved) {
      return conditionPassed();
    }

    return conditionFailed(
      'This action requires the resource to be approved first.'
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return conditionFailed(`Approval check failed: ${message}`);
  }
};

/**
 * Approval required condition definition
 * Ready to use with flexAuth.defineCondition()
 */
export const approvalRequiredCondition = {
  key: 'approval_required',
  displayName: 'Requires Approval',
  description: 'Action can only be performed after resource is approved',
  handler: approvalRequiredHandler,
} as const;
