/**
 * Cache Key Generation Utilities
 * Centralized cache key builders for consistent key formatting
 */

/**
 * Hash context object for cache key generation
 * Creates a deterministic short hash from context data
 */
export function hashContext(context: Record<string, unknown>): string {
  // Sort keys for deterministic output
  const sorted = JSON.stringify(context, Object.keys(context).sort());

  // Use btoa for browser compatibility or Buffer for Node
  if (typeof btoa !== 'undefined') {
    return btoa(sorted).slice(0, 16);
  }
  return Buffer.from(sorted).toString('base64').slice(0, 16);
}

/**
 * Cache key prefix
 */
export const CACHE_PREFIX = 'flexauth' as const;

/**
 * Cache key builders
 */
export const CacheKey = {
  /**
   * Build a permission check cache key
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
      return `${base}:${hashContext(context)}`;
    }
    return base;
  },

  /**
   * Build an all-permissions cache key for a subject
   */
  allPermissions(subjectId: string, tenantId: string): string {
    return `${CACHE_PREFIX}:subject:${subjectId}:tenant:${tenantId}:all`;
  },

  /**
   * Build a subject invalidation pattern
   */
  subjectPattern(subjectType: string, subjectId: string): string {
    return `${CACHE_PREFIX}:${subjectType}:${subjectId}:*`;
  },

  /**
   * Build a tenant invalidation pattern
   */
  tenantPattern(tenantId: string): string {
    return `${CACHE_PREFIX}:tenant:${tenantId}:*`;
  },

  /**
   * Build a role cache key
   */
  role(roleId: string): string {
    return `${CACHE_PREFIX}:role:${roleId}`;
  },

  /**
   * Build a role permissions cache key
   */
  rolePermissions(roleId: string): string {
    return `${CACHE_PREFIX}:role:${roleId}:permissions`;
  },

  /**
   * Build a resource-action cache key
   */
  resourceAction(resource: string, action: string): string {
    return `${CACHE_PREFIX}:ra:${resource}:${action}`;
  },

  /**
   * Build a resource-action ID lookup cache key
   */
  resourceActionId(resource: string, action: string): string {
    return `${CACHE_PREFIX}:raid:${resource}:${action}`;
  },

  /**
   * Build a subject roles cache key
   */
  subjectRoles(subjectType: string, subjectId: string, tenantId: string): string {
    return `${CACHE_PREFIX}:sr:${subjectType}:${subjectId}:${tenantId}`;
  },

  /**
   * Build a super admin check cache key
   */
  superAdmin(subjectType: string, subjectId: string): string {
    return `${CACHE_PREFIX}:sa:${subjectType}:${subjectId}`;
  },

  /**
   * Build a permission matrix cache key
   */
  permissionMatrix(tenantId: string): string {
    return `${CACHE_PREFIX}:matrix:${tenantId}`;
  },

  /**
   * Build a resources list cache key
   */
  resources(): string {
    return `${CACHE_PREFIX}:resources`;
  },

  /**
   * Build an actions list cache key
   */
  actions(): string {
    return `${CACHE_PREFIX}:actions`;
  },

  /**
   * Build a conditions list cache key
   */
  conditions(): string {
    return `${CACHE_PREFIX}:conditions`;
  },

  /**
   * Build an invalidation pattern for all permission checks
   */
  allPermissionChecksPattern(): string {
    return `${CACHE_PREFIX}:*:*:*:*`;
  },

  /**
   * Build an invalidation pattern for a specific resource
   */
  resourcePattern(resource: string): string {
    return `${CACHE_PREFIX}:*:*:${resource}:*`;
  },

  /**
   * Build an invalidation pattern for a specific action
   */
  actionPattern(action: string): string {
    return `${CACHE_PREFIX}:*:*:*:${action}:*`;
  },
} as const;

/**
 * Cache TTL values in seconds
 */
export const CacheTTL = {
  /** Individual permission check: 5 minutes */
  PERMISSION_CHECK: 300,

  /** All permissions bulk: 1 minute */
  ALL_PERMISSIONS: 60,

  /** Permission matrix: 30 seconds */
  PERMISSION_MATRIX: 30,

  /** Role data: 10 minutes */
  ROLE_DATA: 600,

  /** Subject roles: 5 minutes */
  SUBJECT_ROLES: 300,

  /** Super admin status: 5 minutes */
  SUPER_ADMIN: 300,

  /** Resource/Action definitions: 1 hour */
  DEFINITIONS: 3600,

  /** Resource-action mappings: 1 hour */
  RESOURCE_ACTIONS: 3600,
} as const;
