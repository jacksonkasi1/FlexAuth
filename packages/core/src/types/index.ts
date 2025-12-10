/**
 * FlexAuth Core Types
 * Central export point for all type definitions
 */

// Subject types
export {
  type Subject,
  type SubjectType,
  createSubject,
  normalizeSubject,
  isSubject,
} from './subject';

// Resource types
export {
  type ResourceDefinition,
  type Resource,
  createResourceDefinition,
  isValidResourceKey,
  isResourceDefinition,
} from './resource';

// Action types
export {
  type ActionDefinition,
  type Action,
  type ActionCategory,
  CRUD_ACTIONS,
  WORKFLOW_ACTIONS,
  createActionDefinition,
  isValidActionKey,
  isActionDefinition,
} from './action';

// Condition types
export {
  type ConditionResult,
  type ConditionHandler,
  type ConditionDefinition,
  type Condition,
  type AppliedCondition,
  createConditionDefinition,
  isValidConditionKey,
  isConditionDefinition,
  isAppliedCondition,
  conditionPassed,
  conditionFailed,
} from './condition';

// Permission types
export {
  type PermissionResolvedBy,
  type PermissionCheck,
  type CheckContext,
  type CheckRequest,
  type PermissionConfig,
  type SubjectPermissionConfig,
  type RolePermission,
  type SubjectPermission,
  type ResourceAction,
  type PermissionsMap,
  permissionAllowed,
  permissionDenied,
  defaultDeny,
  isPermissionExpired,
} from './permission';

// Role types
export {
  type RoleInput,
  type Role,
  type RoleWithPermissions,
  type RolePermissionEntry,
  type SubjectRole,
  type SubjectRoleScope,
  type AssignRoleOptions,
  createRoleInput,
  isValidRoleKey,
  isRoleInput,
  isRoleAssignmentExpired,
  hasParentRole,
} from './role';

// Tenant types
export {
  type TenantSettings,
  type TenantInput,
  type Tenant,
  type TenantWithStats,
  createTenantInput,
  isValidTenantKey,
  isTenantInput,
  getTenantSetting,
  mergeTenantSettings,
} from './tenant';

// Config types
export {
  type DatabaseAdapter,
  type Logger,
  type FlexAuthConfig,
  DEFAULT_CONFIG,
  mergeConfig,
  createDefaultLogger,
  createNoopLogger,
  validateConfig,
} from './config';

// Audit types
export {
  type AuditDecision,
  type AuditAction,
  type AuditLog,
  type AuditLogInput,
  type AuditLogQueryOptions,
  type SuperAdminTransfer,
  type SuperAdminTransferInput,
  createAuditLogInput,
  createAuditQueryOptions,
  matchesAuditQuery,
} from './audit';
