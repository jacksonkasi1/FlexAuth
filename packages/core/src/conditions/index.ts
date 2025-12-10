/**
 * FlexAuth Built-in Conditions
 * Export all condition implementations and the evaluator
 */

// Condition Evaluator
export {
  ConditionEvaluator,
  createConditionEvaluator,
  type ConditionEvaluationResult,
} from "./evaluator";

// Approval Required Condition
export {
  approvalRequiredHandler,
  approvalRequiredCondition,
  type ApprovalChecker,
  type ApprovalRequiredContext,
} from "./approval-required";

// Own Records Condition
export {
  ownRecordsHandler,
  ownRecordsCondition,
  type OwnRecordsContext,
} from "./own-records";

// Same Department Condition
export {
  sameDepartmentHandler,
  sameDepartmentCondition,
  type SameDepartmentContext,
} from "./same-department";

// Business Hours Condition
export {
  businessHoursHandler,
  businessHoursCondition,
  isWithinBusinessHours,
  DEFAULT_BUSINESS_HOURS,
  type BusinessHoursParams,
  type BusinessHoursContext,
} from "./business-hours";

// IP Whitelist Condition
export {
  ipWhitelistHandler,
  ipWhitelistCondition,
  isValidIpAddress,
  isValidCidr,
  type IpWhitelistParams,
  type IpWhitelistContext,
} from "./ip-whitelist";

// Import conditions for the array export
import { approvalRequiredCondition } from "./approval-required";
import { ownRecordsCondition } from "./own-records";
import { sameDepartmentCondition } from "./same-department";
import { businessHoursCondition } from "./business-hours";
import { ipWhitelistCondition } from "./ip-whitelist";

/**
 * All built-in conditions as an array
 * Ready to register with flexAuth.defineConditions()
 */
export const builtInConditions = [
  approvalRequiredCondition,
  ownRecordsCondition,
  sameDepartmentCondition,
  businessHoursCondition,
  ipWhitelistCondition,
] as const;
