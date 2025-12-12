/**
 * FlexAuth Permission Service
 * Handles all permission-related admin operations
 */

import type { DatabaseAdapter, Logger, EqFunction } from "@/types/config";
import { resolveTable } from "@/types/config";
import type { CacheAdapter } from "@/adapters/types";
import type { AppliedCondition } from "@/types/condition";
import type {
  SetRolePermissionOptions,
  SetSubjectPermissionOptions,
  PermissionMatrixEntry,
  SubjectPermissionMatrix,
} from "./types";

/**
 * Permission service configuration
 */
export interface PermissionServiceConfig {
  /** Database adapter */
  db: DatabaseAdapter;

  /** Cache adapter */
  cache: CacheAdapter;

  /** Logger instance */
  logger: Logger;
}

/**
 * Resource-action pair
 */
export interface ResourceActionPair {
  /** Resource key */
  resource: string;

  /** Action key */
  action: string;
}

/**
 * Permission service for admin operations
 * Handles permission assignment and querying
 */
export class PermissionService {
  private db: DatabaseAdapter;
  private cache: CacheAdapter;
  private logger: Logger;
  private eq: EqFunction;

  constructor(config: PermissionServiceConfig) {
    this.db = config.db;
    this.cache = config.cache;
    this.logger = config.logger;
    // Get eq function from db adapter or use a default that throws
    this.eq =
      config.db.eq ||
      (() => {
        throw new Error("eq function not provided in database adapter");
      });
  }

  /**
   * Get or create a resource-action mapping
   */
  async getOrCreateResourceAction(
    resource: string,
    action: string,
  ): Promise<{ id: string }> {
    try {
      // Query all active resource-actions and find the matching one
      const allResourceActions = await this.db.query.resourceActions.findMany({
        where: (
          ra: { isActive: boolean },
          { eq }: { eq: (a: boolean, b: boolean) => boolean },
        ) => eq(ra.isActive, true),
        with: {
          resource: true,
          action: true,
        },
      });

      // Find the matching resource-action by resource and action keys
      const existing = (
        allResourceActions as Array<{
          id: string;
          resource?: { key: string };
          action?: { key: string };
        }>
      ).find(
        (ra) => ra.resource?.key === resource && ra.action?.key === action,
      );

      if (existing) {
        return { id: existing.id };
      }

      // Get resource and action IDs
      const resourceRecord = await this.db.query.resources.findFirst({
        where: (
          r: { key: string; isActive: boolean },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
          },
        ) => and(eq(r.key, resource), eq(r.isActive, true)),
      });

      const actionRecord = await this.db.query.actions.findFirst({
        where: (
          a: { key: string; isActive: boolean },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
          },
        ) => and(eq(a.key, action), eq(a.isActive, true)),
      });

      if (!resourceRecord || !actionRecord) {
        throw new Error(
          `Resource '${resource}' or action '${action}' not found`,
        );
      }

      const resourceId = (resourceRecord as { id: string }).id;
      const actionId = (actionRecord as { id: string }).id;

      // Create new mapping
      const resourceActionsTable = resolveTable(
        this.db,
        "flexauth_resource_actions",
      ) as { id: unknown };
      const results = await this.db
        .insert(resourceActionsTable)
        .values({
          resourceId,
          actionId,
          isActive: true,
          createdAt: new Date(),
        })
        .returning();

      const inserted = results[0] as { id: string } | undefined;
      if (!inserted) {
        throw new Error("Failed to create resource-action mapping");
      }
      return { id: inserted.id };
    } catch (error) {
      this.logger.error(
        `Failed to get/create resource-action: ${resource}:${action}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Set a permission for a role
   */
  async setRolePermission(
    roleId: string,
    resource: string,
    action: string,
    options: SetRolePermissionOptions,
  ): Promise<void> {
    try {
      const { id: resourceActionId } = await this.getOrCreateResourceAction(
        resource,
        action,
      );

      // Check if permission already exists
      const existing = await this.db.query.rolePermissions.findFirst({
        where: (
          rp: { roleId: string; resourceActionId: string },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: string, b: string) => boolean;
          },
        ) =>
          and(eq(rp.roleId, roleId), eq(rp.resourceActionId, resourceActionId)),
      });

      const rolePermissionsTable = resolveTable(
        this.db,
        "flexauth_role_permissions",
      ) as { id: unknown };
      if (existing) {
        // Update existing permission
        const existingId = (existing as { id: string }).id;
        await this.db
          .update(rolePermissionsTable)
          .set({
            isAllowed: options.isAllowed,
            conditions: options.conditions || [],
            updatedAt: new Date(),
          })
          .where(this.eq(rolePermissionsTable.id, existingId))
          .returning();
      } else {
        // Create new permission
        await this.db
          .insert(rolePermissionsTable)
          .values({
            roleId,
            resourceActionId,
            isAllowed: options.isAllowed,
            conditions: options.conditions || [],
            createdAt: new Date(),
            updatedAt: new Date(),
          })
          .returning();
      }

      // Invalidate cache
      await this.invalidateRolePermissionCache(roleId);

      this.logger.info(
        `Role permission set: ${roleId} - ${resource}:${action} = ${options.isAllowed}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to set role permission: ${roleId} - ${resource}:${action}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Remove a permission from a role
   */
  async removeRolePermission(
    roleId: string,
    resource: string,
    action: string,
  ): Promise<void> {
    try {
      const { id: resourceActionId } = await this.getOrCreateResourceAction(
        resource,
        action,
      );

      await this.db.delete("flexauth_role_permissions").where({
        roleId,
        resourceActionId,
      });

      // Invalidate cache
      await this.invalidateRolePermissionCache(roleId);

      this.logger.info(
        `Role permission removed: ${roleId} - ${resource}:${action}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to remove role permission: ${roleId} - ${resource}:${action}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Set a direct permission for a subject
   */
  async setSubjectPermission(
    subjectId: string,
    subjectType: string,
    tenantId: string,
    resource: string,
    action: string,
    options: SetSubjectPermissionOptions,
  ): Promise<void> {
    try {
      const { id: resourceActionId } = await this.getOrCreateResourceAction(
        resource,
        action,
      );

      // Check if permission already exists
      const existing = await this.db.query.subjectPermissions.findFirst({
        where: (
          sp: {
            subjectId: string;
            subjectType: string;
            tenantId: string;
            resourceActionId: string;
          },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: string, b: string) => boolean;
          },
        ) =>
          and(
            eq(sp.subjectId, subjectId),
            eq(sp.subjectType, subjectType),
            eq(sp.tenantId, tenantId),
            eq(sp.resourceActionId, resourceActionId),
          ),
      });

      const subjectPermissionsTable = resolveTable(
        this.db,
        "flexauth_subject_permissions",
      ) as { id: unknown };
      if (existing) {
        // Update existing permission
        const existingId = (existing as { id: string }).id;
        await this.db
          .update(subjectPermissionsTable)
          .set({
            isAllowed: options.isAllowed,
            conditions: options.conditions || [],
            expiresAt: options.expiresAt || null,
            reason: options.reason || null,
            updatedAt: new Date(),
          })
          .where(this.eq(subjectPermissionsTable.id, existingId))
          .returning();
      } else {
        // Create new permission
        await this.db.insert(subjectPermissionsTable).values({
          subjectId,
          subjectType,
          tenantId,
          resourceActionId,
          isAllowed: options.isAllowed,
          conditions: options.conditions || [],
          expiresAt: options.expiresAt || null,
          reason: options.reason || null,
          grantedBy: options.grantedBy || null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }

      // Invalidate cache
      await this.invalidateSubjectPermissionCache(subjectId, subjectType);

      this.logger.info(
        `Subject permission set: ${subjectType}:${subjectId} - ${resource}:${action} = ${options.isAllowed}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to set subject permission: ${subjectId} - ${resource}:${action}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Remove a direct permission from a subject
   */
  async removeSubjectPermission(
    subjectId: string,
    subjectType: string,
    tenantId: string,
    resource: string,
    action: string,
  ): Promise<void> {
    try {
      const { id: resourceActionId } = await this.getOrCreateResourceAction(
        resource,
        action,
      );

      await this.db.delete("flexauth_subject_permissions").where({
        subjectId,
        subjectType,
        tenantId,
        resourceActionId,
      });

      // Invalidate cache
      await this.invalidateSubjectPermissionCache(subjectId, subjectType);

      this.logger.info(
        `Subject permission removed: ${subjectType}:${subjectId} - ${resource}:${action}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to remove subject permission: ${subjectId} - ${resource}:${action}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get all permissions for a role
   */
  async getRolePermissions(roleId: string): Promise<PermissionMatrixEntry[]> {
    try {
      const permissions = await this.db.query.rolePermissions.findMany({
        where: (
          rp: { roleId: string },
          { eq }: { eq: (a: string, b: string) => boolean },
        ) => eq(rp.roleId, roleId),
        with: {
          resourceAction: {
            with: {
              resource: true,
              action: true,
            },
          },
        },
      });

      return permissions.map((p: unknown) => {
        const perm = p as {
          isAllowed: boolean;
          conditions: AppliedCondition[];
          resourceAction?: {
            resource?: { key: string };
            action?: { key: string };
          };
        };

        return {
          resource: perm.resourceAction?.resource?.key || "",
          action: perm.resourceAction?.action?.key || "",
          isAllowed: perm.isAllowed,
          conditions: perm.conditions || [],
          source: roleId,
          sourceType: "role" as const,
        };
      });
    } catch (error) {
      this.logger.error(`Failed to get role permissions: ${roleId}`, error);
      throw error;
    }
  }

  /**
   * Get all direct permissions for a subject
   */
  async getSubjectDirectPermissions(
    subjectId: string,
    subjectType: string,
    tenantId: string,
  ): Promise<PermissionMatrixEntry[]> {
    try {
      const permissions = await this.db.query.subjectPermissions.findMany({
        where: (
          sp: { subjectId: string; subjectType: string; tenantId: string },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: string, b: string) => boolean;
          },
        ) =>
          and(
            eq(sp.subjectId, subjectId),
            eq(sp.subjectType, subjectType),
            eq(sp.tenantId, tenantId),
          ),
        with: {
          resourceAction: {
            with: {
              resource: true,
              action: true,
            },
          },
        },
      });

      return permissions.map((p: unknown) => {
        const perm = p as {
          isAllowed: boolean;
          conditions: AppliedCondition[];
          resourceAction?: {
            resource?: { key: string };
            action?: { key: string };
          };
        };

        return {
          resource: perm.resourceAction?.resource?.key || "",
          action: perm.resourceAction?.action?.key || "",
          isAllowed: perm.isAllowed,
          conditions: perm.conditions || [],
          source: "direct",
          sourceType: "direct" as const,
        };
      });
    } catch (error) {
      this.logger.error(
        `Failed to get subject direct permissions: ${subjectId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get the full permission matrix for a subject
   */
  async getSubjectPermissionMatrix(
    subjectId: string,
    subjectType: string,
    tenantId: string,
  ): Promise<SubjectPermissionMatrix> {
    try {
      // Get subject's roles
      const subjectRoles = await this.db.query.subjectRoles.findMany({
        where: (
          sr: {
            subjectId: string;
            subjectType: string;
            tenantId: string;
            isActive: boolean;
          },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
          },
        ) =>
          and(
            eq(sr.subjectId, subjectId),
            eq(sr.subjectType, subjectType),
            eq(sr.tenantId, tenantId),
            eq(sr.isActive, true),
          ),
        with: {
          role: true,
        },
      });

      // Check if super admin
      const isSuperAdmin = subjectRoles.some((sr: unknown) => {
        const role = sr as { isSuperAdmin: boolean };
        return role.isSuperAdmin;
      });

      // Get all permissions from roles
      const rolePermissions: PermissionMatrixEntry[] = [];
      const roles: SubjectPermissionMatrix["roles"] = [];

      for (const sr of subjectRoles) {
        const subjectRole = sr as {
          roleId: string;
          role: { id: string; key: string; displayName: string };
        };

        roles.push({
          id: subjectRole.role.id,
          key: subjectRole.role.key,
          displayName: subjectRole.role.displayName,
        });

        const perms = await this.getRolePermissions(subjectRole.roleId);
        rolePermissions.push(...perms);
      }

      // Get direct permissions
      const directPermissions = await this.getSubjectDirectPermissions(
        subjectId,
        subjectType,
        tenantId,
      );

      // Merge permissions (direct permissions override role permissions)
      const permissionMap = new Map<string, PermissionMatrixEntry>();

      // Add role permissions first
      for (const perm of rolePermissions) {
        const key = `${perm.resource}:${perm.action}`;
        permissionMap.set(key, perm);
      }

      // Override with direct permissions
      for (const perm of directPermissions) {
        const key = `${perm.resource}:${perm.action}`;
        permissionMap.set(key, perm);
      }

      return {
        subjectId,
        subjectType,
        tenantId,
        isSuperAdmin,
        roles,
        permissions: Array.from(permissionMap.values()),
      };
    } catch (error) {
      this.logger.error(
        `Failed to get subject permission matrix: ${subjectId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Bulk set permissions for a role
   */
  async bulkSetRolePermissions(
    roleId: string,
    permissions: Array<{
      resource: string;
      action: string;
      isAllowed: boolean;
      conditions?: AppliedCondition[];
    }>,
  ): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;

    for (const perm of permissions) {
      try {
        await this.setRolePermission(roleId, perm.resource, perm.action, {
          isAllowed: perm.isAllowed,
          conditions: perm.conditions,
        });
        success++;
      } catch {
        failed++;
      }
    }

    return { success, failed };
  }

  /**
   * Invalidate cache for role permissions
   */
  private async invalidateRolePermissionCache(roleId: string): Promise<void> {
    try {
      await this.cache.invalidatePattern(`flexauth:role:${roleId}:*`);
      await this.cache.invalidatePattern(`flexauth:*:role:${roleId}:*`);
    } catch (error) {
      this.logger.warn(
        `Failed to invalidate role permission cache: ${roleId}`,
        error,
      );
    }
  }

  /**
   * Invalidate cache for subject permissions
   */
  private async invalidateSubjectPermissionCache(
    subjectId: string,
    subjectType: string,
  ): Promise<void> {
    try {
      await this.cache.invalidatePattern(
        `flexauth:${subjectType}:${subjectId}:*`,
      );
    } catch (error) {
      this.logger.warn(
        `Failed to invalidate subject permission cache: ${subjectId}`,
        error,
      );
    }
  }
}

/**
 * Create a permission service instance
 */
export function createPermissionService(
  config: PermissionServiceConfig,
): PermissionService {
  return new PermissionService(config);
}
