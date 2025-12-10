/**
 * Bulk Permission Check
 * Efficiently check multiple permissions at once
 * Optimized for UI rendering where many permission checks are needed
 */

import type { Subject } from "@/types/subject";
import type { CheckContext, PermissionsMap } from "@/types/permission";
import type { PermissionEngineConfig } from "./check-permission";
import { checkPermission, checkCached } from "./check-permission";
import { CacheKey, CacheTTL } from "./cache-keys";

/**
 * Single check item for bulk operations
 */
export interface BulkCheckItem {
  /** Action to check */
  action: string;

  /** Resource to check */
  resource: string;

  /** Optional context for this specific check */
  context?: CheckContext;
}

/**
 * Result of a bulk permission check
 */
export interface BulkCheckResult {
  /** Map of "resource:action" to boolean */
  permissions: Record<string, boolean>;

  /** Number of cache hits */
  cacheHits: number;

  /** Number of cache misses (required DB lookup) */
  cacheMisses: number;
}

/**
 * Build key for bulk result map
 */
function buildResultKey(resource: string, action: string): string {
  return `${resource}:${action}`;
}

/**
 * Check multiple permissions in bulk
 * Optimizes by checking cache first for all, then resolving uncached in parallel
 *
 * @param config - Permission engine configuration
 * @param subject - The subject requesting access
 * @param checks - Array of permission checks to perform
 * @param baseContext - Base context to merge with each check's context
 * @returns Map of permission results and cache statistics
 *
 * @example
 * const result = await checkBulk(config, userId, [
 *   { action: 'read', resource: 'case' },
 *   { action: 'update', resource: 'case' },
 *   { action: 'delete', resource: 'case' },
 * ]);
 * // result.permissions = { 'case:read': true, 'case:update': true, 'case:delete': false }
 */
export async function checkBulk(
  config: PermissionEngineConfig,
  subject: Subject,
  checks: BulkCheckItem[],
  baseContext?: CheckContext,
): Promise<BulkCheckResult> {
  const { cacheEnabled, logger } = config;

  const permissions: Record<string, boolean> = {};
  let cacheHits = 0;
  let cacheMisses = 0;

  // If no checks, return empty result
  if (checks.length === 0) {
    return { permissions, cacheHits, cacheMisses };
  }

  // Track which checks need resolution
  const uncachedChecks: BulkCheckItem[] = [];

  // Check cache first for all items
  if (cacheEnabled) {
    const cachePromises = checks.map(async (check) => {
      const key = buildResultKey(check.resource, check.action);
      const cached = await checkCached(
        config,
        subject,
        check.action,
        check.resource,
      );
      return { key, cached, check };
    });

    const cacheResults = await Promise.all(cachePromises);

    for (const { key, cached, check } of cacheResults) {
      if (cached !== null) {
        permissions[key] = cached;
        cacheHits++;
      } else {
        uncachedChecks.push(check);
        cacheMisses++;
      }
    }
  } else {
    // Caching disabled, all checks need resolution
    uncachedChecks.push(...checks);
    cacheMisses = checks.length;
  }

  // Resolve uncached permissions in parallel
  if (uncachedChecks.length > 0) {
    const resolvePromises = uncachedChecks.map(async (check) => {
      const context = {
        ...baseContext,
        ...check.context,
      };

      const result = await checkPermission(config, {
        subject,
        action: check.action,
        resource: check.resource,
        context,
      });

      return {
        key: buildResultKey(check.resource, check.action),
        allowed: result.allowed,
      };
    });

    const results = await Promise.all(resolvePromises);

    for (const { key, allowed } of results) {
      permissions[key] = allowed;
    }
  }

  logger.debug(
    `Bulk check: ${checks.length} checks, ${cacheHits} cache hits, ${cacheMisses} misses`,
  );

  return { permissions, cacheHits, cacheMisses };
}

/**
 * Get all permissions for a subject
 * Returns a nested map of resource -> action -> allowed
 *
 * @param config - Permission engine configuration
 * @param subject - The subject to get permissions for
 * @param tenantId - Tenant ID for multi-tenant systems
 * @returns Nested map of all permissions
 *
 * @example
 * const perms = await getAllPermissions(config, userId, tenantId);
 * // perms = {
 * //   case: { read: true, update: true, delete: false },
 * //   document: { read: true, upload: true }
 * // }
 */
export async function getAllPermissions(
  config: PermissionEngineConfig,
  subject: Subject,
  tenantId: string,
): Promise<PermissionsMap> {
  const { db, cache, cacheEnabled, logger } = config;

  // Check cache first
  if (cacheEnabled) {
    const cacheKey = CacheKey.allPermissions(
      subject.type,
      subject.id,
      tenantId,
    );
    const cached = await cache.get<PermissionsMap>(cacheKey);
    if (cached) {
      logger.debug(`All permissions cache hit for ${subject.id}`);
      return cached;
    }
  }

  const permissions: PermissionsMap = {};

  try {
    // Get all active resource-actions
    const resourceActions = (await db.query.resourceActions.findMany({
      where: (
        ra: { isActive: boolean },
        { eq }: { eq: (a: boolean, b: boolean) => boolean },
      ) => eq(ra.isActive, true),
      with: {
        resource: true,
        action: true,
      },
    })) as Array<{
      resource?: { key: string };
      action?: { key: string };
    }>;

    // Build check items
    const checks: BulkCheckItem[] = [];
    for (const ra of resourceActions) {
      if (ra.resource && ra.action) {
        checks.push({
          action: ra.action.key,
          resource: ra.resource.key,
          context: { tenantId },
        });
      }
    }

    // Perform bulk check
    const result = await checkBulk(config, subject, checks, { tenantId });

    // Transform to nested map
    for (const [key, allowed] of Object.entries(result.permissions)) {
      const [resource, action] = key.split(":");
      if (!permissions[resource]) {
        permissions[resource] = {};
      }
      permissions[resource][action] = allowed;
    }

    // Cache result (shorter TTL since it's aggregated)
    if (cacheEnabled) {
      const cacheKey = CacheKey.allPermissions(
        subject.type,
        subject.id,
        tenantId,
      );
      await cache.set(cacheKey, permissions, CacheTTL.ALL_PERMISSIONS);
    }
  } catch (error) {
    logger.error("Error getting all permissions:", error);
  }

  return permissions;
}

/**
 * Check if subject has any of the specified permissions
 *
 * @param config - Permission engine configuration
 * @param subject - The subject requesting access
 * @param checks - Array of permission checks (any must pass)
 * @param baseContext - Base context for all checks
 * @returns True if at least one permission is granted
 */
export async function checkAny(
  config: PermissionEngineConfig,
  subject: Subject,
  checks: BulkCheckItem[],
  baseContext?: CheckContext,
): Promise<boolean> {
  // Check each permission until one passes
  for (const check of checks) {
    const context = {
      ...baseContext,
      ...check.context,
    };

    const result = await checkPermission(config, {
      subject,
      action: check.action,
      resource: check.resource,
      context,
    });

    if (result.allowed) {
      return true;
    }
  }

  return false;
}

/**
 * Check if subject has all of the specified permissions
 *
 * @param config - Permission engine configuration
 * @param subject - The subject requesting access
 * @param checks - Array of permission checks (all must pass)
 * @param baseContext - Base context for all checks
 * @returns True if all permissions are granted
 */
export async function checkAll(
  config: PermissionEngineConfig,
  subject: Subject,
  checks: BulkCheckItem[],
  baseContext?: CheckContext,
): Promise<boolean> {
  const result = await checkBulk(config, subject, checks, baseContext);

  // Check if all permissions are granted
  return Object.values(result.permissions).every((allowed) => allowed);
}

/**
 * Filter a list of items by permission
 * Useful for filtering lists of resources the user can access
 *
 * @param config - Permission engine configuration
 * @param subject - The subject requesting access
 * @param items - Items to filter
 * @param action - Action to check
 * @param getResource - Function to get resource key from item
 * @param getContext - Optional function to get context from item
 * @returns Filtered items that the subject has permission to access
 */
export async function filterByPermission<T>(
  config: PermissionEngineConfig,
  subject: Subject,
  items: T[],
  action: string,
  getResource: (item: T) => string,
  getContext?: (item: T) => CheckContext,
): Promise<T[]> {
  if (items.length === 0) {
    return [];
  }

  // Build checks for each item
  const checks: BulkCheckItem[] = items.map((item) => ({
    action,
    resource: getResource(item),
    context: getContext?.(item),
  }));

  // Perform bulk check
  const result = await checkBulk(config, subject, checks);

  // Filter items based on permissions
  return items.filter((item) => {
    const key = buildResultKey(getResource(item), action);
    return result.permissions[key] === true;
  });
}
