/**
 * FlexAuth Permission Engine
 * Export all engine functions and utilities
 */

// Cache key utilities
export {
  hashContext,
  CACHE_PREFIX,
  CacheKey,
  CacheTTL,
} from './cache-keys';

// Core permission check functions
export {
  type PermissionEngineConfig,
  checkSuperAdmin,
  getResourceAction,
  getSubjectPermission,
  getSubjectRoles,
  getRolePermission,
  resolvePermission,
  checkPermission,
  checkCached,
} from './check-permission';

// Bulk permission check functions
export {
  type BulkCheckItem,
  type BulkCheckResult,
  checkBulk,
  getAllPermissions,
  checkAny,
  checkAll,
  filterByPermission,
} from './bulk-check';
