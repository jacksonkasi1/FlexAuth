/**
 * FlexAuth Role Service
 * Handles all role-related admin operations
 */

import type { DatabaseAdapter, Logger, EqFunction } from "@/types/config";
import { resolveTable } from "@/types/config";
import type { CacheAdapter } from "@/adapters/types";
import type {
  CreateRoleOptions,
  UpdateRoleOptions,
  CreateRoleResult,
  RoleWithPermissions,
} from "./types";

/**
 * Role service configuration
 */
export interface RoleServiceConfig {
  /** Database adapter */
  db: DatabaseAdapter;

  /** Cache adapter */
  cache: CacheAdapter;

  /** Logger instance */
  logger: Logger;
}

/**
 * Role service for admin operations
 * Handles CRUD operations for roles
 */
export class RoleService {
  private db: DatabaseAdapter;
  private cache: CacheAdapter;
  private logger: Logger;
  private eq: EqFunction;

  constructor(config: RoleServiceConfig) {
    this.db = config.db;
    this.cache = config.cache;
    this.logger = config.logger;
    this.eq =
      config.db.eq ||
      (() => {
        throw new Error("eq function not provided in database adapter");
      });
  }

  /**
   * Create a new role
   */
  async createRole(
    tenantId: string,
    options: CreateRoleOptions,
  ): Promise<CreateRoleResult> {
    try {
      const rolesTable = resolveTable(this.db, "flexauth_roles");
      const results = await this.db
        .insert(rolesTable)
        .values({
          tenantId,
          key: options.key,
          displayName: options.displayName,
          description: options.description || null,
          parentRoleId: options.parentRoleId || null,
          isSystem: options.isSystem ?? false,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      const inserted = results[0] as { id: string } | undefined;
      if (!inserted) {
        throw new Error("Failed to create role");
      }
      const id = inserted.id;

      this.logger.info(
        `Role created: ${options.key} (${id}) in tenant ${tenantId}`,
      );

      return { id, key: options.key };
    } catch (error) {
      this.logger.error(`Failed to create role: ${options.key}`, error);
      throw error;
    }
  }

  /**
   * Update an existing role
   */
  async updateRole(roleId: string, options: UpdateRoleOptions): Promise<void> {
    try {
      const rolesTable = resolveTable(this.db, "flexauth_roles") as {
        id: unknown;
      };
      const idColumn = rolesTable.id;
      await this.db
        .update(rolesTable)
        .set({
          ...options,
          updatedAt: new Date(),
        })
        .where(this.eq(idColumn, roleId))
        .returning();

      // Invalidate cache for this role
      await this.invalidateRoleCache(roleId);

      this.logger.info(`Role updated: ${roleId}`);
    } catch (error) {
      this.logger.error(`Failed to update role: ${roleId}`, error);
      throw error;
    }
  }

  /**
   * Delete a role (soft delete by setting isActive to false)
   */
  async deleteRole(roleId: string, hard = false): Promise<void> {
    try {
      // Invalidate cache before deletion
      await this.invalidateRoleCache(roleId);

      // Get the roles table - it's a Drizzle table with .id column
      const rolesTable = resolveTable(this.db, "flexauth_roles") as {
        id: unknown;
      };

      // Access the id column from the table for the where clause
      const idColumn = rolesTable.id;

      if (hard) {
        await this.db.delete(rolesTable).where(this.eq(idColumn, roleId));
        this.logger.info(`Role hard deleted: ${roleId}`);
      } else {
        await this.db
          .update(rolesTable)
          .set({
            isActive: false,
            updatedAt: new Date(),
          })
          .where(this.eq(idColumn, roleId))
          .returning();
        this.logger.info(`Role soft deleted: ${roleId}`);
      }
    } catch (error) {
      this.logger.error(`Failed to delete role: ${roleId}`, error);
      throw error;
    }
  }

  /**
   * Get a role by ID
   */
  async getRoleById(roleId: string): Promise<RoleWithPermissions | null> {
    try {
      const role = await this.db.query.roles.findFirst({
        where: (
          r: { id: string },
          { eq }: { eq: (a: string, b: string) => boolean },
        ) => eq(r.id, roleId),
        with: {
          rolePermissions: {
            with: {
              resourceAction: {
                with: {
                  resource: true,
                  action: true,
                },
              },
            },
          },
        },
      });

      if (!role) {
        return null;
      }

      return this.mapToRoleWithPermissions(role);
    } catch (error) {
      this.logger.error(`Failed to get role: ${roleId}`, error);
      throw error;
    }
  }

  /**
   * Get a role by key within a tenant
   */
  async getRoleByKey(
    tenantId: string,
    key: string,
  ): Promise<RoleWithPermissions | null> {
    try {
      const role = await this.db.query.roles.findFirst({
        where: (
          r: { tenantId: string; key: string },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: string, b: string) => boolean;
          },
        ) => and(eq(r.tenantId, tenantId), eq(r.key, key)),
        with: {
          rolePermissions: {
            with: {
              resourceAction: {
                with: {
                  resource: true,
                  action: true,
                },
              },
            },
          },
        },
      });

      if (!role) {
        return null;
      }

      return this.mapToRoleWithPermissions(role);
    } catch (error) {
      this.logger.error(`Failed to get role by key: ${key}`, error);
      throw error;
    }
  }

  /**
   * Get all roles for a tenant
   */
  async getRoles(
    tenantId: string,
    options?: { includeInactive?: boolean },
  ): Promise<RoleWithPermissions[]> {
    try {
      const roles = await this.db.query.roles.findMany({
        where: (
          r: { tenantId: string; isActive: boolean },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
          },
        ) => {
          if (options?.includeInactive) {
            return eq(r.tenantId, tenantId);
          }
          return and(eq(r.tenantId, tenantId), eq(r.isActive, true));
        },
        with: {
          rolePermissions: {
            with: {
              resourceAction: {
                with: {
                  resource: true,
                  action: true,
                },
              },
            },
          },
        },
      });

      return roles.map((role: unknown) => this.mapToRoleWithPermissions(role));
    } catch (error) {
      this.logger.error(`Failed to get roles for tenant: ${tenantId}`, error);
      throw error;
    }
  }

  /**
   * Get child roles (roles that inherit from this role)
   */
  async getChildRoles(roleId: string): Promise<RoleWithPermissions[]> {
    try {
      const roles = await this.db.query.roles.findMany({
        where: (
          r: { parentRoleId: string; isActive: boolean },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
          },
        ) => and(eq(r.parentRoleId, roleId), eq(r.isActive, true)),
        with: {
          rolePermissions: {
            with: {
              resourceAction: {
                with: {
                  resource: true,
                  action: true,
                },
              },
            },
          },
        },
      });

      return roles.map((role: unknown) => this.mapToRoleWithPermissions(role));
    } catch (error) {
      this.logger.error(`Failed to get child roles for: ${roleId}`, error);
      throw error;
    }
  }

  /**
   * Count subjects assigned to a role
   */
  async countSubjectsWithRole(roleId: string): Promise<number> {
    try {
      const results = await this.db.query.subjectRoles.findMany({
        where: (
          sr: { roleId: string; isActive: boolean },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
          },
        ) => and(eq(sr.roleId, roleId), eq(sr.isActive, true)),
      });

      return results.length;
    } catch (error) {
      this.logger.error(`Failed to count subjects with role: ${roleId}`, error);
      throw error;
    }
  }

  /**
   * Invalidate cache for a role
   */
  private async invalidateRoleCache(roleId: string): Promise<void> {
    try {
      await this.cache.invalidatePattern(`flexauth:role:${roleId}:*`);
      // Also invalidate any subject caches that might have this role
      await this.cache.invalidatePattern(`flexauth:*:role:${roleId}:*`);
    } catch (error) {
      this.logger.warn(`Failed to invalidate role cache: ${roleId}`, error);
    }
  }

  /**
   * Map database result to RoleWithPermissions
   */
  private mapToRoleWithPermissions(role: unknown): RoleWithPermissions {
    const r = role as {
      id: string;
      key: string;
      displayName: string;
      description: string | null;
      parentRoleId: string | null;
      isSystem: boolean;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
      rolePermissions?: Array<{
        isAllowed: boolean;
        conditions: unknown[];
        resourceAction?: {
          resource?: { key: string };
          action?: { key: string };
        };
      }>;
    };

    const permissions = (r.rolePermissions || []).map((rp) => ({
      resource: rp.resourceAction?.resource?.key || "",
      action: rp.resourceAction?.action?.key || "",
      isAllowed: rp.isAllowed,
      conditions:
        rp.conditions as RoleWithPermissions["permissions"][0]["conditions"],
    }));

    return {
      id: r.id,
      key: r.key,
      displayName: r.displayName,
      description: r.description,
      parentRoleId: r.parentRoleId,
      isSystem: r.isSystem,
      isActive: r.isActive,
      permissions,
      subjectCount: 0, // Will be populated separately if needed
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }
}

/**
 * Create a role service instance
 */
export function createRoleService(config: RoleServiceConfig): RoleService {
  return new RoleService(config);
}
