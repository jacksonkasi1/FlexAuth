/**
 * Own Records Condition
 * Only allows action on records owned by the subject
 */

import type { ConditionHandler, ConditionResult } from '@/types/condition';
import { conditionPassed, conditionFailed } from '@/types/condition';

/**
 * Context required for own_records condition
 */
export interface OwnRecordsContext {
  /** The subject/user ID making the request */
  subjectId?: string;

  /** The owner ID of the resource being accessed */
  resourceOwnerId?: string;
}

/**
 * Own records condition handler
 * Checks if the subject owns the resource they are trying to access
 *
 * @example
 * // In your route handler, pass the owner info in context:
 * const allowed = await flexAuth.can(userId, 'update', 'document', {
 *   subjectId: userId,
 *   resourceOwnerId: document.createdBy
 * });
 */
export const ownRecordsHandler: ConditionHandler = (
  context: Record<string, unknown>
): ConditionResult => {
  const { subjectId, resourceOwnerId } = context as OwnRecordsContext;

  // If no subject ID provided, cannot verify ownership
  if (!subjectId) {
    return conditionFailed(
      'Cannot verify ownership: subject ID not provided in context.'
    );
  }

  // If no resource owner ID provided, cannot verify ownership
  if (!resourceOwnerId) {
    return conditionFailed(
      'Cannot verify ownership: resource owner ID not provided in context.'
    );
  }

  // Check if subject owns the resource
  if (subjectId === resourceOwnerId) {
    return conditionPassed();
  }

  return conditionFailed(
    'You can only perform this action on your own records.'
  );
};

/**
 * Own records condition definition
 * Ready to use with flexAuth.defineCondition()
 */
export const ownRecordsCondition = {
  key: 'own_records',
  displayName: 'Own Records Only',
  description: 'Only allows action on records owned by the current user',
  handler: ownRecordsHandler,
} as const;
