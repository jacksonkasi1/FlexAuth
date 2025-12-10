/**
 * Same Department Condition
 * Only allows action on resources within the same department
 */

import type { ConditionHandler, ConditionResult } from '@/types/condition';
import { conditionPassed, conditionFailed } from '@/types/condition';

/**
 * Context required for same_department condition
 */
export interface SameDepartmentContext {
  /** The department ID of the subject/user making the request */
  subjectDepartmentId?: string;

  /** The department ID of the resource being accessed */
  resourceDepartmentId?: string;
}

/**
 * Same department condition handler
 * Checks if the subject is in the same department as the resource
 *
 * @example
 * // In your route handler, pass the department info in context:
 * const allowed = await flexAuth.can(userId, 'read', 'patient_record', {
 *   subjectDepartmentId: user.departmentId,
 *   resourceDepartmentId: patientRecord.departmentId
 * });
 */
export const sameDepartmentHandler: ConditionHandler = (
  context: Record<string, unknown>
): ConditionResult => {
  const { subjectDepartmentId, resourceDepartmentId } =
    context as SameDepartmentContext;

  // If no subject department ID provided, cannot verify
  if (!subjectDepartmentId) {
    return conditionFailed(
      'Cannot verify department access: subject department ID not provided in context.'
    );
  }

  // If no resource department ID provided, cannot verify
  if (!resourceDepartmentId) {
    return conditionFailed(
      'Cannot verify department access: resource department ID not provided in context.'
    );
  }

  // Check if subject is in the same department as the resource
  if (subjectDepartmentId === resourceDepartmentId) {
    return conditionPassed();
  }

  return conditionFailed(
    'You can only access records from your department.'
  );
};

/**
 * Same department condition definition
 * Ready to use with flexAuth.defineCondition()
 */
export const sameDepartmentCondition = {
  key: 'same_department',
  displayName: 'Same Department Only',
  description: 'Only allows action on resources within the same department',
  handler: sameDepartmentHandler,
} as const;
