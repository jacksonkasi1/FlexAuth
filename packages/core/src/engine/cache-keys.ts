/**
 * FlexAuth Engine Cache Keys
 * Cache key builders and TTL constants for the permission engine
 */

import { hashContext as baseHashContext } from "@/adapters/cache-adapter";

/**
 * Cache prefix for all FlexAuth keys
 */
export const CACHE_PREFIX = "flexauth" as const;

/**
 * Cache TTL values in seconds
 */
export const CacheTTL = {
  /** Permission check result: 5 minutes */
  PERMISSION_CHECK: 300,

  /** All permissions for a subject: 1 minute */
  ALL_PERMISSIONS: 60,

  /** Super admin status: 5 minutes */
  SUPER_ADMIN: 300,

  /** Subject roles: 5 minutes */
  SUBJECT_ROLES: 300,

  /** Resource action mappings: 10 minutes */
  RESOURCE_ACTIONS: 600,

  /** Role data: 10 minutes */
  ROLE_DATA: 600,

  /** Permission matrix: 30 seconds */
  PERMISSION_MATRIX: 30,
} as const;

/**
 * Cache key builders for the permission engine
 */
export const CacheKey = {
  /**
   * Build a permission check cache key
   * @param subjectType - Type of subject (e.g., 'user')
   * @param subjectId - Subject identifier
   * @param resource - Resource being accessed
   * @param action - Action being performed
   * @param context - Optional context for the check
   */
  permission(
    subjectType: string,
    subjectId: string,
    resource: string,
    action: string,
    context?: Record<string, unknown>
  ): string {
    const base = `${CACHE_PREFIX}:${subjectType}:${subjectId}:${resource}:${action}`;
    if (context && Object.keys(context).length > 0) {
      const hash = hashContext(context);
      return `${base}:${hash}`;
    }
    return base;
  },

  /**
   * Build a super admin check cache key
   * @param subjectType - Type of subject
   * @param subjectId - Subject identifier
   */
  superAdmin(subjectType: string, subjectId: string): string {
    return `${CACHE_PREFIX}:superadmin:${subjectType}:${subjectId}`;
  },

  /**
   * Build a subject roles cache key
   * @param subjectType - Type of subject
   * @param subjectId - Subject identifier
   * @param tenantId - Tenant identifier
   */
  subjectRoles(
    subjectType: string,
    subjectId: string,
    tenantId: string
  ): string {
    return `${CACHE_PREFIX}:${subjectType}:${subjectId}:tenant:${tenantId}:roles`;
  },

  /**
   * Build a resource-action ID cache key
   * @param resource - Resource key
   * @param action - Action key
   */
  resourceActionId(resource: string, action: string): string {
    return `${CACHE_PREFIX}:ra:${resource}:${action}:id`;
  },

  /**
   * Build an all-permissions cache key
   * @param subjectType - Type of subject
   * @param subjectId - Subject identifier
   * @param tenantId - Tenant identifier
   */
  allPermissions(
    subjectType: string,
    subjectId: string,
    tenantId: string
  ): string {
    return `${CACHE_PREFIX}:${subjectType}:${subjectId}:tenant:${tenantId}:all`;
  },

  /**
   * Build a role cache key
   * @param roleId - Role identifier
   */
  role(roleId: string): string {
    return `${CACHE_PREFIX}:role:${roleId}`;
  },

  /**
   * Build a subject invalidation pattern
   * @param subjectType - Type of subject
   * @param subjectId - Subject identifier
   */
  subjectPattern(subjectType: string, subjectId: string): string {
    return `${CACHE_PREFIX}:${subjectType}:${subjectId}:*`;
  },

  /**
   * Build a tenant invalidation pattern
   * @param tenantId - Tenant identifier
   */
  tenantPattern(tenantId: string): string {
    return `${CACHE_PREFIX}:*:tenant:${tenantId}:*`;
  },

  /**
   * Build a role invalidation pattern
   * @param roleId - Role identifier
   */
  rolePattern(roleId: string): string {
    return `${CACHE_PREFIX}:role:${roleId}:*`;
  },
} as const;

/**
 * Hash a context object for cache key generation
 * Re-exports from adapters for convenience
 */
export function hashContext(context: Record<string, unknown>): string {
  return baseHashContext(context);
}
