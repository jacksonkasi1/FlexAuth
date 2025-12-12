/**
 * Permission Check Engine
 * Core permission resolution logic
 * Handles the complete permission check flow including caching and condition evaluation
 */

import type { Subject } from "@/types/subject";
import type {
  CheckRequest,
  CheckContext,
  PermissionCheck,
  RolePermission,
  SubjectPermission,
  ResourceAction,
} from "@/types/permission";
import type { AppliedCondition } from "@/types/condition";
import type { Role, SubjectRole } from "@/types/role";
import type { ConditionEvaluator } from "@/conditions/evaluator";
import type { DatabaseAdapter, Logger } from "@/types/config";
import type { CacheAdapter } from "@/adapters/types";
import {
  permissionAllowed,
  permissionDenied,
  defaultDeny,
} from "@/types/permission";
import { CacheKey, CacheTTL } from "./cache-keys";

/**
 * Permission engine configuration
 */
export interface PermissionEngineConfig {
  /** Database adapter */
  db: DatabaseAdapter;

  /** Cache adapter */
  cache: CacheAdapter;

  /** Condition evaluator instance */
  conditionEvaluator: ConditionEvaluator;

  /** Logger instance */
  logger: Logger;

  /** Whether caching is enabled */
  cacheEnabled: boolean;

  /** Cache TTL in seconds */
  cacheTTL: number;

  /** Whether audit logging is enabled */
  auditEnabled: boolean;
}

/**
 * Check if a subject is a super admin
 */
export async function checkSuperAdmin(
  config: PermissionEngineConfig,
  subject: Subject,
): Promise<boolean> {
  const { db, cache, cacheEnabled, logger } = config;

  // Check cache first
  if (cacheEnabled) {
    const cacheKey = CacheKey.superAdmin(subject.type, subject.id);
    const cached = await cache.get<boolean>(cacheKey);
    if (cached !== null) {
      return cached;
    }
  }

  try {
    // Query database for super admin status
    const result = await db.query.subjectRoles.findFirst({
      where: (
        sr: SubjectRole,
        {
          and,
          eq,
        }: {
          and: (...args: boolean[]) => boolean;
          eq: (a: unknown, b: unknown) => boolean;
        },
      ) =>
        and(
          eq(sr.subjectId, subject.id),
          eq(sr.subjectType, subject.type),
          eq(sr.isSuperAdmin, true),
          eq(sr.isActive, true),
        ),
    });

    const isSuperAdmin = !!result;

    // Cache result
    if (cacheEnabled) {
      const cacheKey = CacheKey.superAdmin(subject.type, subject.id);
      await cache.set(cacheKey, isSuperAdmin, CacheTTL.SUPER_ADMIN);
    }

    return isSuperAdmin;
  } catch (error) {
    logger.error("Error checking super admin status:", error);
    return false;
  }
}

/**
 * Resource-action with related data
 */
interface ResourceActionWithRelations extends ResourceAction {
  resource?: { key: string };
  action?: { key: string };
}

/**
 * Get resource-action mapping from database
 */
export async function getResourceAction(
  config: PermissionEngineConfig,
  resource: string,
  action: string,
): Promise<ResourceAction | null> {
  const { db, cache, cacheEnabled, logger } = config;

  // Check cache first
  if (cacheEnabled) {
    const cacheKey = CacheKey.resourceActionId(resource, action);
    const cached = await cache.get<ResourceAction>(cacheKey);
    if (cached !== null) {
      return cached;
    }
  }

  try {
    // Query all active resource-actions with their relations
    // We need to fetch all and filter because Drizzle's findFirst
    // doesn't support filtering on nested relation fields directly
    const results = (await db.query.resourceActions.findMany({
      where: (
        ra: { isActive: boolean },
        { eq }: { eq: (a: boolean, b: boolean) => boolean },
      ) => eq(ra.isActive, true),
      with: {
        resource: true,
        action: true,
      },
    })) as ResourceActionWithRelations[];

    // Find the matching resource-action by resource and action keys
    const matchingResult = results.find(
      (ra) => ra.resource?.key === resource && ra.action?.key === action,
    );

    if (matchingResult) {
      // Cache result
      if (cacheEnabled) {
        const cacheKey = CacheKey.resourceActionId(resource, action);
        await cache.set(cacheKey, matchingResult, CacheTTL.RESOURCE_ACTIONS);
      }

      return matchingResult as ResourceAction;
    }

    return null;
  } catch (error) {
    logger.error(
      `Error getting resource-action for ${resource}:${action}:`,
      error,
    );
    return null;
  }
}

/**
 * Get subject's direct permission for a resource-action
 */
export async function getSubjectPermission(
  config: PermissionEngineConfig,
  subject: Subject,
  resourceActionId: string,
  tenantId: string,
): Promise<SubjectPermission | null> {
  const { db, logger } = config;

  try {
    const result = await db.query.subjectPermissions.findFirst({
      where: (
        sp: SubjectPermission,
        {
          and,
          eq,
        }: {
          and: (...args: boolean[]) => boolean;
          eq: (a: unknown, b: unknown) => boolean;
        },
      ) =>
        and(
          eq(sp.subjectId, subject.id),
          eq(sp.subjectType, subject.type),
          eq(sp.resourceActionId, resourceActionId),
          eq(sp.tenantId, tenantId),
        ),
    });

    return (result as SubjectPermission | undefined) ?? null;
  } catch (error) {
    logger.error("Error getting subject permission:", error);
    return null;
  }
}

/**
 * Get subject's roles for a tenant
 */
export async function getSubjectRoles(
  config: PermissionEngineConfig,
  subject: Subject,
  tenantId: string,
): Promise<(SubjectRole & { role: Role })[]> {
  const { db, cache, cacheEnabled, logger } = config;

  // Check cache first
  if (cacheEnabled) {
    const cacheKey = CacheKey.subjectRoles(subject.type, subject.id, tenantId);
    const cached = await cache.get<(SubjectRole & { role: Role })[]>(cacheKey);
    if (cached !== null) {
      return cached;
    }
  }

  try {
    const results = await db.query.subjectRoles.findMany({
      where: (
        sr: SubjectRole,
        {
          and,
          eq,
        }: {
          and: (...args: boolean[]) => boolean;
          eq: (a: unknown, b: unknown) => boolean;
        },
      ) =>
        and(
          eq(sr.subjectId, subject.id),
          eq(sr.subjectType, subject.type),
          eq(sr.tenantId, tenantId),
          eq(sr.isActive, true),
        ),
      with: {
        role: true,
      },
    });

    // Cache result
    if (cacheEnabled) {
      const cacheKey = CacheKey.subjectRoles(
        subject.type,
        subject.id,
        tenantId,
      );
      await cache.set(cacheKey, results, CacheTTL.SUBJECT_ROLES);
    }

    return results as (SubjectRole & { role: Role })[];
  } catch (error) {
    logger.error("Error getting subject roles:", error);
    return [];
  }
}

/**
 * Get role's permission for a resource-action
 */
export async function getRolePermission(
  config: PermissionEngineConfig,
  roleId: string,
  resourceActionId: string,
): Promise<RolePermission | null> {
  const { db, logger } = config;

  try {
    const result = await db.query.rolePermissions.findFirst({
      where: (
        rp: RolePermission,
        {
          and,
          eq,
        }: {
          and: (...args: boolean[]) => boolean;
          eq: (a: unknown, b: unknown) => boolean;
        },
      ) =>
        and(eq(rp.roleId, roleId), eq(rp.resourceActionId, resourceActionId)),
    });

    return (result as RolePermission | undefined) ?? null;
  } catch (error) {
    logger.error("Error getting role permission:", error);
    return null;
  }
}

/**
 * Evaluate conditions for a permission
 */
async function evaluateConditions(
  config: PermissionEngineConfig,
  conditions: AppliedCondition[],
  context: CheckContext,
): Promise<{ passed: boolean; reason?: string; failedCondition?: string }> {
  const { conditionEvaluator } = config;

  if (!conditions || conditions.length === 0) {
    return { passed: true };
  }

  const result = await conditionEvaluator.evaluateAll(
    conditions,
    context as Record<string, unknown>,
  );

  return {
    passed: result.passed,
    reason: result.reason,
    failedCondition: result.failedCondition,
  };
}

/**
 * Check inherited permission from parent role
 */
async function checkInheritedPermission(
  config: PermissionEngineConfig,
  parentRoleId: string,
  resourceActionId: string,
  context: CheckContext,
): Promise<PermissionCheck> {
  // Get parent role's permission
  const parentPermission = await getRolePermission(
    config,
    parentRoleId,
    resourceActionId,
  );

  if (parentPermission && parentPermission.isAllowed) {
    // Check conditions if any
    if (parentPermission.conditions && parentPermission.conditions.length > 0) {
      const conditionResult = await evaluateConditions(
        config,
        parentPermission.conditions,
        context,
      );

      if (!conditionResult.passed) {
        return permissionDenied(
          "condition_failed",
          conditionResult.reason || "Condition check failed",
          { condition: conditionResult.failedCondition },
        );
      }
    }

    return permissionAllowed("inherited_permission", {
      reason: "Permission inherited from parent role",
    });
  }

  return defaultDeny();
}

/**
 * Core permission resolution logic
 * Follows the resolution flow: Super Admin -> Subject Permission -> Role Permission -> Inherited -> Default Deny
 */
export async function resolvePermission(
  config: PermissionEngineConfig,
  request: CheckRequest,
): Promise<PermissionCheck> {
  const { subject, action, resource, context } = request;
  const { logger } = config;

  const tenantId = context.tenantId || "";

  // 1. Check if super admin
  const isSuperAdmin = await checkSuperAdmin(config, subject);
  if (isSuperAdmin) {
    logger.debug(`Super admin access granted for ${subject.id}`);
    return permissionAllowed("super_admin", { reason: "Super admin access" });
  }

  // 2. Get resource-action ID
  const resourceAction = await getResourceAction(config, resource, action);
  if (!resourceAction) {
    logger.debug(`Invalid action '${action}' for resource '${resource}'`);
    return permissionDenied(
      "invalid_action",
      `Action '${action}' is not valid for resource '${resource}'`,
    );
  }

  // 3. Check subject-level permission (direct override)
  const subjectPermission = await getSubjectPermission(
    config,
    subject,
    resourceAction.id,
    tenantId,
  );

  if (subjectPermission) {
    // Check if expired
    if (
      subjectPermission.expiresAt &&
      new Date() > subjectPermission.expiresAt
    ) {
      logger.debug(`Subject permission expired for ${subject.id}`);
    } else {
      // Check conditions if any
      if (
        subjectPermission.conditions &&
        subjectPermission.conditions.length > 0
      ) {
        const conditionResult = await evaluateConditions(
          config,
          subjectPermission.conditions,
          context,
        );

        if (!conditionResult.passed) {
          return permissionDenied(
            "condition_failed",
            conditionResult.reason || "Condition check failed",
            { condition: conditionResult.failedCondition },
          );
        }
      }

      if (subjectPermission.isAllowed) {
        return permissionAllowed("subject_permission", {
          reason: "Direct permission granted",
        });
      } else {
        return permissionDenied(
          "subject_permission",
          "Direct permission denied",
        );
      }
    }
  }

  // 4. Check role-level permissions
  const roles = await getSubjectRoles(config, subject, tenantId);

  for (const subjectRole of roles) {
    // Skip expired role assignments
    // Skip if subjectRole is invalid or expired
    if (!subjectRole) {
      continue;
    }
    if (subjectRole.expiresAt && new Date() > subjectRole.expiresAt) {
      continue;
    }

    const role = subjectRole.role;
    if (!role || !role.isActive) {
      continue;
    }

    const rolePermission = await getRolePermission(
      config,
      role.id,
      resourceAction.id,
    );

    if (rolePermission && rolePermission.isAllowed) {
      // Check conditions if any
      if (rolePermission.conditions && rolePermission.conditions.length > 0) {
        const conditionResult = await evaluateConditions(
          config,
          rolePermission.conditions,
          context,
        );

        if (!conditionResult.passed) {
          // Try next role instead of immediately failing
          continue;
        }
      }

      return permissionAllowed("role_permission", {
        reason: `Granted via role: ${role.displayName}`,
        role: role.key,
      });
    }
  }

  // 5. Check parent roles (inheritance)
  for (const subjectRole of roles) {
    if (!subjectRole) {
      continue;
    }
    const role = subjectRole.role;
    if (!role || !role.parentRoleId) {
      continue;
    }

    const inheritedResult = await checkInheritedPermission(
      config,
      role.parentRoleId,
      resourceAction.id,
      context,
    );

    if (inheritedResult.allowed) {
      return {
        ...inheritedResult,
        reason: "Inherited from parent role",
        resolvedBy: "inherited_permission",
      };
    }
  }

  // 6. Default deny
  logger.debug(`Default deny for ${subject.id} on ${resource}:${action}`);
  return defaultDeny();
}

/**
 * Main permission check function with caching
 */
export async function checkPermission(
  config: PermissionEngineConfig,
  request: CheckRequest,
): Promise<PermissionCheck> {
  const { subject, action, resource, context } = request;
  const { cache, cacheEnabled, cacheTTL, logger } = config;

  // Generate cache key
  const cacheKey = CacheKey.permission(
    subject.type,
    subject.id,
    resource,
    action,
    context,
  );

  // Check cache first
  if (cacheEnabled) {
    try {
      const cached = await cache.get<PermissionCheck>(cacheKey);
      if (cached) {
        logger.debug(`Cache hit for ${cacheKey}`);
        return cached;
      }
    } catch (error) {
      logger.warn("Cache get error:", error);
    }
  }

  // Resolve permission
  const result = await resolvePermission(config, request);

  // Cache result
  if (cacheEnabled) {
    try {
      await cache.set(cacheKey, result, cacheTTL || CacheTTL.PERMISSION_CHECK);
    } catch (error) {
      logger.warn("Cache set error:", error);
    }
  }

  return result;
}

/**
 * Check if cache has a permission result
 */
export async function checkCached(
  config: PermissionEngineConfig,
  subject: Subject,
  action: string,
  resource: string,
): Promise<boolean | null> {
  const { cache, cacheEnabled } = config;

  if (!cacheEnabled) {
    return null;
  }

  const cacheKey = CacheKey.permission(
    subject.type,
    subject.id,
    resource,
    action,
  );
  const cached = await cache.get<PermissionCheck>(cacheKey);

  return cached ? cached.allowed : null;
}
