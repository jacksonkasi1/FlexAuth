/**
 * FlexAuth Core
 * Flexible Role-Based Access Control System
 *
 * @packageDocumentation
 */

// Main FlexAuth class
export { FlexAuth, createFlexAuth } from "./flexauth";

// Types
export {
  // Subject types
  type Subject,
  type SubjectType,
  createSubject,
  normalizeSubject,
  isSubject,

  // Resource types
  type ResourceDefinition,
  type Resource,
  createResourceDefinition,
  isValidResourceKey,
  isResourceDefinition,

  // Action types
  type ActionDefinition,
  type Action,
  type ActionCategory,
  CRUD_ACTIONS,
  WORKFLOW_ACTIONS,
  createActionDefinition,
  isValidActionKey,
  isActionDefinition,

  // Condition types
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

  // Permission types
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

  // Role types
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

  // Tenant types
  type TenantSettings,
  type TenantInput,
  type Tenant,
  type TenantWithStats,
  createTenantInput,
  isValidTenantKey,
  isTenantInput,
  getTenantSetting,
  mergeTenantSettings,

  // Config types
  type DatabaseAdapter,
  type Logger,
  type FlexAuthConfig,
  DEFAULT_CONFIG,
  mergeConfig,
  createDefaultLogger,
  createNoopLogger,
  validateConfig,

  // Audit types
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
} from "./types";

// Cache Adapters
export {
  type CacheAdapter,
  CACHE_TTL,
  CacheKeys,
  hashContext,
  MemoryAdapter,
  createMemoryAdapter,
  RedisAdapter,
  createRedisAdapter,
} from "./adapters";

// Conditions
export {
  ConditionEvaluator,
  createConditionEvaluator,
  type ConditionEvaluationResult,

  // Built-in conditions
  approvalRequiredHandler,
  approvalRequiredCondition,
  type ApprovalChecker,
  type ApprovalRequiredContext,
  ownRecordsHandler,
  ownRecordsCondition,
  type OwnRecordsContext,
  sameDepartmentHandler,
  sameDepartmentCondition,
  type SameDepartmentContext,
  businessHoursHandler,
  businessHoursCondition,
  isWithinBusinessHours,
  DEFAULT_BUSINESS_HOURS,
  type BusinessHoursParams,
  type BusinessHoursContext,
  ipWhitelistHandler,
  ipWhitelistCondition,
  isValidIpAddress,
  isValidCidr,
  type IpWhitelistParams,
  type IpWhitelistContext,
  builtInConditions,
} from "./conditions";

// Engine
export {
  CACHE_PREFIX,
  CacheKey,
  CacheTTL,
  type PermissionEngineConfig,
  checkSuperAdmin,
  getResourceAction,
  getSubjectPermission,
  getSubjectRoles,
  getRolePermission,
  resolvePermission,
  checkPermission,
  checkCached,
  type BulkCheckItem,
  type BulkCheckResult,
  checkBulk,
  getAllPermissions,
  checkAny,
  checkAll,
  filterByPermission,
} from "./engine";

// Utilities
export {
  FlexAuthError,
  ConfigurationError,
  PermissionDeniedError,
  NotFoundError,
  ValidationError,
  DatabaseError,
  CacheError,
  ConditionError,
  SuperAdminRequiredError,
  TenantRequiredError,
  isFlexAuthError,
  isPermissionDeniedError,
  getUserFriendlyMessage,
} from "./utils";

// Admin Module
export {
  // Types
  type CreateRoleOptions,
  type UpdateRoleOptions,
  type SetRolePermissionOptions,
  type SetSubjectPermissionOptions,
  type AssignRoleToSubjectOptions,
  type AuditLogQueryOptions as AdminAuditLogQueryOptions,
  type CreateRoleResult,
  type PermissionMatrixEntry,
  type SubjectPermissionMatrix,
  type RoleWithPermissions as AdminRoleWithPermissions,
  type SuperAdminTransferRecord,
  type TenantStats,
  type BatchOperationResult,

  // Services
  RoleService,
  createRoleService,
  type RoleServiceConfig,
  PermissionService,
  createPermissionService,
  type PermissionServiceConfig,
  type ResourceActionPair,
  SubjectService,
  createSubjectService,
  type SubjectServiceConfig,
  type SubjectRoleAssignment,
  type SubjectWithRoles,
  AuditService,
  createAuditService,
  type AuditServiceConfig,
  type AuditLogEntry,
  type AuditLogStats,
  type CreateAuditLogInput,
  TenantService,
  createTenantService,
  type TenantServiceConfig,
  type TenantSettings as AdminTenantSettings,
  type CreateTenantOptions,
  type UpdateTenantOptions,
  type TenantRecord,

  // Factory
  createAdminServices,
  type AdminServicesConfig,
  type AdminServices,
} from "./admin";
