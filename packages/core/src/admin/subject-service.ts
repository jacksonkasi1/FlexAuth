/**
 * FlexAuth Subject Service
 * Handles all subject-related admin operations (role assignments, super admin management)
 */

import type { DatabaseAdapter, Logger, EqFunction } from "@/types/config";
import { resolveTable } from "@/types/config";
import type { CacheAdapter } from "@/adapters/types";
import type { SubjectRoleScope } from "@/types/role";
import type {
  AssignRoleToSubjectOptions,
  SuperAdminTransferRecord,
  BatchOperationResult,
} from "./types";

/**
 * Subject service configuration
 */
export interface SubjectServiceConfig {
  /** Database adapter */
  db: DatabaseAdapter;

  /** Cache adapter */
  cache: CacheAdapter;

  /** Logger instance */
  logger: Logger;
}

/**
 * Subject role assignment record
 */
export interface SubjectRoleAssignment {
  /** Assignment ID */
  id: string;

  /** Subject ID */
  subjectId: string;

  /** Subject type */
  subjectType: string;

  /** Role ID */
  roleId: string;

  /** Tenant ID */
  tenantId: string;

  /** Whether this grants super admin status */
  isSuperAdmin: boolean;

  /** Scope restriction for the role */
  scope: SubjectRoleScope | null;

  /** Who assigned this role */
  assignedBy: string | null;

  /** Expiration date for the role assignment */
  expiresAt: Date | null;

  /** Whether the assignment is active */
  isActive: boolean;

  /** Created timestamp */
  createdAt: Date;

  /** Updated timestamp */
  updatedAt: Date;

  /** Role details */
  role?: {
    id: string;
    key: string;
    displayName: string;
  };
}

/**
 * Subject with roles
 */
export interface SubjectWithRoles {
  /** Subject ID */
  subjectId: string;

  /** Subject type */
  subjectType: string;

  /** Whether the subject is a super admin */
  isSuperAdmin: boolean;

  /** Role assignments */
  roles: SubjectRoleAssignment[];
}

/**
 * Subject service for admin operations
 * Handles role assignments and super admin management
 */
export class SubjectService {
  private db: DatabaseAdapter;
  private cache: CacheAdapter;
  private logger: Logger;
  private eq: EqFunction;

  constructor(config: SubjectServiceConfig) {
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
   * Assign a role to a subject
   */
  async assignRole(
    subjectId: string,
    roleId: string,
    tenantId: string,
    options?: AssignRoleToSubjectOptions,
  ): Promise<{ id: string }> {
    try {
      const subjectType = options?.subjectType || "user";

      // Check if assignment already exists
      const existing = await this.db.query.subjectRoles.findFirst({
        where: (
          sr: {
            subjectId: string;
            subjectType: string;
            roleId: string;
            tenantId: string;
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
            eq(sr.subjectId, subjectId),
            eq(sr.subjectType, subjectType),
            eq(sr.roleId, roleId),
            eq(sr.tenantId, tenantId),
          ),
      });

      const subjectRolesTable = resolveTable(
        this.db,
        "flexauth_subject_roles",
      ) as { id: unknown };

      if (existing) {
        // Reactivate existing assignment
        const existingId = (existing as { id: string }).id;
        await this.db
          .update(subjectRolesTable)
          .set({
            isActive: true,
            isSuperAdmin: options?.isSuperAdmin ?? false,
            scope: options?.scope || null,
            assignedBy: options?.assignedBy || null,
            expiresAt: options?.expiresAt || null,
            updatedAt: new Date(),
          })
          .where(this.eq(subjectRolesTable.id, existingId))
          .returning();

        // Invalidate cache
        await this.invalidateSubjectCache(subjectId, subjectType);

        this.logger.info(
          `Role assignment reactivated: ${roleId} to ${subjectType}:${subjectId}`,
        );
        return { id: existingId };
      }

      // Create new assignment
      const results = await this.db
        .insert(subjectRolesTable)
        .values({
          subjectId,
          subjectType,
          roleId,
          tenantId,
          isSuperAdmin: options?.isSuperAdmin ?? false,
          scope: options?.scope || null,
          assignedBy: options?.assignedBy || null,
          expiresAt: options?.expiresAt || null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      const inserted = results[0] as { id: string } | undefined;
      if (!inserted) {
        throw new Error("Failed to create role assignment");
      }
      const id = inserted.id;

      // Invalidate cache
      await this.invalidateSubjectCache(subjectId, subjectType);

      this.logger.info(
        `Role assigned: ${roleId} to ${subjectType}:${subjectId}`,
      );
      return { id };
    } catch (error) {
      this.logger.error(
        `Failed to assign role: ${roleId} to ${subjectId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Unassign a role from a subject
   */
  async unassignRole(
    subjectId: string,
    roleId: string,
    tenantId: string,
    subjectType = "user",
  ): Promise<void> {
    try {
      // Find existing assignment first
      const existing = await this.db.query.subjectRoles.findFirst({
        where: (
          sr: {
            subjectId: string;
            subjectType: string;
            roleId: string;
            tenantId: string;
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
            eq(sr.subjectId, subjectId),
            eq(sr.subjectType, subjectType),
            eq(sr.roleId, roleId),
            eq(sr.tenantId, tenantId),
          ),
      });

      if (!existing) {
        throw new Error("Role assignment not found");
      }

      const subjectRolesTable = resolveTable(
        this.db,
        "flexauth_subject_roles",
      ) as { id: unknown };
      const existingId = (existing as { id: string }).id;
      await this.db
        .update(subjectRolesTable)
        .set({
          isActive: false,
          updatedAt: new Date(),
        })
        .where(this.eq(subjectRolesTable.id, existingId))
        .returning();

      // Invalidate cache
      await this.invalidateSubjectCache(subjectId, subjectType);

      this.logger.info(
        `Role unassigned: ${roleId} from ${subjectType}:${subjectId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to unassign role: ${roleId} from ${subjectId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get all role assignments for a subject
   */
  async getSubjectRoles(
    subjectId: string,
    subjectType: string,
    tenantId: string,
    options?: { includeInactive?: boolean },
  ): Promise<SubjectRoleAssignment[]> {
    try {
      const assignments = await this.db.query.subjectRoles.findMany({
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
        ) => {
          if (options?.includeInactive) {
            return and(
              eq(sr.subjectId, subjectId),
              eq(sr.subjectType, subjectType),
              eq(sr.tenantId, tenantId),
            );
          }
          return and(
            eq(sr.subjectId, subjectId),
            eq(sr.subjectType, subjectType),
            eq(sr.tenantId, tenantId),
            eq(sr.isActive, true),
          );
        },
        with: {
          role: true,
        },
      });

      return assignments.map((a: unknown) =>
        this.mapToSubjectRoleAssignment(a),
      );
    } catch (error) {
      this.logger.error(`Failed to get subject roles: ${subjectId}`, error);
      throw error;
    }
  }

  /**
   * Get subject with all roles
   */
  async getSubjectWithRoles(
    subjectId: string,
    subjectType: string,
    tenantId: string,
  ): Promise<SubjectWithRoles> {
    try {
      const roles = await this.getSubjectRoles(
        subjectId,
        subjectType,
        tenantId,
      );
      const isSuperAdmin = roles.some((r) => r.isSuperAdmin);

      return {
        subjectId,
        subjectType,
        isSuperAdmin,
        roles,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get subject with roles: ${subjectId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get all subjects with a specific role
   */
  async getSubjectsWithRole(
    roleId: string,
    tenantId: string,
  ): Promise<SubjectRoleAssignment[]> {
    try {
      const assignments = await this.db.query.subjectRoles.findMany({
        where: (
          sr: { roleId: string; tenantId: string; isActive: boolean },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
          },
        ) =>
          and(
            eq(sr.roleId, roleId),
            eq(sr.tenantId, tenantId),
            eq(sr.isActive, true),
          ),
        with: {
          role: true,
        },
      });

      return assignments.map((a: unknown) =>
        this.mapToSubjectRoleAssignment(a),
      );
    } catch (error) {
      this.logger.error(`Failed to get subjects with role: ${roleId}`, error);
      throw error;
    }
  }

  /**
   * Get all super admins for a tenant
   */
  async getSuperAdmins(tenantId: string): Promise<SubjectRoleAssignment[]> {
    try {
      const assignments = await this.db.query.subjectRoles.findMany({
        where: (
          sr: { tenantId: string; isSuperAdmin: boolean; isActive: boolean },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
          },
        ) =>
          and(
            eq(sr.tenantId, tenantId),
            eq(sr.isSuperAdmin, true),
            eq(sr.isActive, true),
          ),
        with: {
          role: true,
        },
      });

      return assignments.map((a: unknown) =>
        this.mapToSubjectRoleAssignment(a),
      );
    } catch (error) {
      this.logger.error(
        `Failed to get super admins for tenant: ${tenantId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Check if a subject is a super admin
   */
  async isSuperAdmin(
    subjectId: string,
    subjectType: string,
    tenantId: string,
  ): Promise<boolean> {
    try {
      const assignment = await this.db.query.subjectRoles.findFirst({
        where: (
          sr: {
            subjectId: string;
            subjectType: string;
            tenantId: string;
            isSuperAdmin: boolean;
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
            eq(sr.isSuperAdmin, true),
            eq(sr.isActive, true),
          ),
      });

      return !!assignment;
    } catch (error) {
      this.logger.error(
        `Failed to check super admin status: ${subjectId}`,
        error,
      );
      return false;
    }
  }

  /**
   * Grant super admin status to a subject
   */
  async grantSuperAdmin(
    subjectId: string,
    subjectType: string,
    tenantId: string,
    grantedBy: string,
  ): Promise<void> {
    try {
      // Find existing role assignment or create one
      const existing = await this.db.query.subjectRoles.findFirst({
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
      });

      const subjectRolesTable = resolveTable(
        this.db,
        "flexauth_subject_roles",
      ) as { id: unknown };

      if (existing) {
        const existingId = (existing as { id: string }).id;
        await this.db
          .update(subjectRolesTable)
          .set({
            isSuperAdmin: true,
            assignedBy: grantedBy,
            updatedAt: new Date(),
          })
          .where(this.eq(subjectRolesTable.id, existingId))
          .returning();
      } else {
        // Need a role to grant super admin - use first available role or create system role
        throw new Error(
          "Subject must have at least one role assignment to grant super admin status",
        );
      }

      // Invalidate cache
      await this.invalidateSubjectCache(subjectId, subjectType);

      this.logger.info(
        `Super admin granted to ${subjectType}:${subjectId} by ${grantedBy}`,
      );
    } catch (error) {
      this.logger.error(`Failed to grant super admin: ${subjectId}`, error);
      throw error;
    }
  }

  /**
   * Revoke super admin status from a subject
   */
  async revokeSuperAdmin(
    subjectId: string,
    subjectType: string,
    tenantId: string,
  ): Promise<void> {
    try {
      const assignments = await this.db.query.subjectRoles.findMany({
        where: (
          sr: {
            subjectId: string;
            subjectType: string;
            tenantId: string;
            isSuperAdmin: boolean;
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
            eq(sr.isSuperAdmin, true),
            eq(sr.isActive, true),
          ),
      });

      const subjectRolesTable = resolveTable(
        this.db,
        "flexauth_subject_roles",
      ) as { id: unknown };

      for (const assignment of assignments) {
        const assignmentId = (assignment as { id: string }).id;
        await this.db
          .update(subjectRolesTable)
          .set({
            isSuperAdmin: false,
            updatedAt: new Date(),
          })
          .where(this.eq(subjectRolesTable.id, assignmentId))
          .returning();
      }

      // Invalidate cache
      await this.invalidateSubjectCache(subjectId, subjectType);

      this.logger.info(`Super admin revoked from ${subjectType}:${subjectId}`);
    } catch (error) {
      this.logger.error(`Failed to revoke super admin: ${subjectId}`, error);
      throw error;
    }
  }

  /**
   * Transfer super admin status from one subject to another
   */
  async transferSuperAdmin(
    fromSubjectId: string,
    fromSubjectType: string,
    toSubjectId: string,
    toSubjectType: string,
    tenantId: string,
    transferredBy: string,
    reason?: string,
  ): Promise<SuperAdminTransferRecord> {
    try {
      // Revoke from current super admin
      await this.revokeSuperAdmin(fromSubjectId, fromSubjectType, tenantId);

      // Grant to new super admin (need to ensure they have a role first)
      const toRoles = await this.getSubjectRoles(
        toSubjectId,
        toSubjectType,
        tenantId,
      );
      if (toRoles.length === 0) {
        throw new Error(
          "Target subject must have at least one role assignment",
        );
      }

      const subjectRolesTable = resolveTable(
        this.db,
        "flexauth_subject_roles",
      ) as { id: unknown };
      const superAdminTransfersTable = resolveTable(
        this.db,
        "flexauth_super_admin_transfers",
      );

      await this.db
        .update(subjectRolesTable)
        .set({
          isSuperAdmin: true,
          assignedBy: transferredBy,
          updatedAt: new Date(),
        })
        .where(this.eq(subjectRolesTable.id, toRoles[0].id))
        .returning();

      // Log the transfer
      const transferResults = await this.db
        .insert(superAdminTransfersTable)
        .values({
          tenantId,
          fromSubjectId,
          fromSubjectType,
          toSubjectId,
          toSubjectType,
          reason: reason || null,
          transferredBy,
          createdAt: new Date(),
        })
        .returning();

      const transferInserted = transferResults[0] as { id: string } | undefined;
      if (!transferInserted) {
        throw new Error("Failed to create transfer record");
      }
      const transferId = transferInserted.id;

      // Invalidate caches
      await Promise.all([
        this.invalidateSubjectCache(fromSubjectId, fromSubjectType),
        this.invalidateSubjectCache(toSubjectId, toSubjectType),
      ]);

      this.logger.info(
        `Super admin transferred: ${fromSubjectType}:${fromSubjectId} -> ${toSubjectType}:${toSubjectId}`,
      );

      return {
        id: transferId,
        tenantId,
        fromSubjectId,
        toSubjectId,
        reason: reason || null,
        transferredBy,
        createdAt: new Date(),
      };
    } catch (error) {
      this.logger.error(
        `Failed to transfer super admin: ${fromSubjectId} -> ${toSubjectId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Bulk assign roles to subjects
   */
  async bulkAssignRoles(
    assignments: Array<{
      subjectId: string;
      roleId: string;
      tenantId: string;
      options?: AssignRoleToSubjectOptions;
    }>,
  ): Promise<BatchOperationResult> {
    const result: BatchOperationResult = {
      success: 0,
      failed: 0,
      errors: [],
    };

    for (let i = 0; i < assignments.length; i++) {
      const assignment = assignments[i];
      try {
        await this.assignRole(
          assignment.subjectId,
          assignment.roleId,
          assignment.tenantId,
          assignment.options,
        );
        result.success++;
      } catch (error) {
        result.failed++;
        result.errors.push({
          index: i,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return result;
  }

  /**
   * Invalidate cache for a subject
   */
  private async invalidateSubjectCache(
    subjectId: string,
    subjectType: string,
  ): Promise<void> {
    try {
      await this.cache.invalidatePattern(
        `flexauth:${subjectType}:${subjectId}:*`,
      );
    } catch (error) {
      this.logger.warn(
        `Failed to invalidate subject cache: ${subjectId}`,
        error,
      );
    }
  }

  /**
   * Map database result to SubjectRoleAssignment
   */
  private mapToSubjectRoleAssignment(
    assignment: unknown,
  ): SubjectRoleAssignment {
    const a = assignment as {
      id: string;
      subjectId: string;
      subjectType: string;
      roleId: string;
      tenantId: string;
      isSuperAdmin: boolean;
      scope: SubjectRoleScope | null;
      assignedBy: string | null;
      expiresAt: Date | null;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
      role?: {
        id: string;
        key: string;
        displayName: string;
      };
    };

    return {
      id: a.id,
      subjectId: a.subjectId,
      subjectType: a.subjectType,
      roleId: a.roleId,
      tenantId: a.tenantId,
      isSuperAdmin: a.isSuperAdmin,
      scope: a.scope,
      assignedBy: a.assignedBy,
      expiresAt: a.expiresAt,
      isActive: a.isActive,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
      role: a.role,
    };
  }
}

/**
 * Create a subject service instance
 */
export function createSubjectService(
  config: SubjectServiceConfig,
): SubjectService {
  return new SubjectService(config);
}
