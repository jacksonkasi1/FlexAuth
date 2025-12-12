/**
 * FlexAuth Tenant Service
 * Handles tenant management operations
 */

import type { DatabaseAdapter, Logger, EqFunction } from "@/types/config";
import { resolveTable } from "@/types/config";
import type { CacheAdapter } from "@/adapters/types";
import type { TenantStats } from "./types";

/**
 * Tenant service configuration
 */
export interface TenantServiceConfig {
  /** Database adapter */
  db: DatabaseAdapter;

  /** Cache adapter */
  cache: CacheAdapter;

  /** Logger instance */
  logger: Logger;
}

/**
 * Tenant settings
 */
export interface TenantSettings {
  /** Whether new users require approval */
  requireApproval?: boolean;

  /** Default role for new users */
  defaultRoleId?: string;

  /** Maximum number of roles */
  maxRoles?: number;

  /** Maximum number of super admins */
  maxSuperAdmins?: number;

  /** Audit log retention days */
  auditRetentionDays?: number;

  /** Custom settings */
  custom?: Record<string, unknown>;
}

/**
 * Create tenant options
 */
export interface CreateTenantOptions {
  /** Unique tenant key */
  key: string;

  /** Display name */
  displayName: string;

  /** Description */
  description?: string;

  /** Tenant settings */
  settings?: TenantSettings;
}

/**
 * Update tenant options
 */
export interface UpdateTenantOptions {
  /** Display name */
  displayName?: string;

  /** Description */
  description?: string;

  /** Tenant settings */
  settings?: TenantSettings;

  /** Whether the tenant is active */
  isActive?: boolean;
}

/**
 * Tenant record
 */
export interface TenantRecord {
  /** Tenant ID */
  id: string;

  /** Unique tenant key */
  key: string;

  /** Display name */
  displayName: string;

  /** Description */
  description: string | null;

  /** Tenant settings */
  settings: TenantSettings;

  /** Whether the tenant is active */
  isActive: boolean;

  /** Created timestamp */
  createdAt: Date;

  /** Updated timestamp */
  updatedAt: Date;
}

/**
 * Tenant service for admin operations
 * Handles tenant CRUD and management
 */
export class TenantService {
  private db: DatabaseAdapter;
  private cache: CacheAdapter;
  private logger: Logger;
  private eq: EqFunction;

  constructor(config: TenantServiceConfig) {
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
   * Create a new tenant
   */
  async createTenant(options: CreateTenantOptions): Promise<{ id: string }> {
    try {
      const tenantsTable = resolveTable(this.db, "flexauth_tenants");
      const results = await this.db
        .insert(tenantsTable)
        .values({
          key: options.key,
          displayName: options.displayName,
          description: options.description || null,
          settings: options.settings || {},
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      const inserted = results[0] as { id: string } | undefined;
      if (!inserted) {
        throw new Error("Failed to create tenant");
      }
      const id = inserted.id;

      this.logger.info(`Tenant created: ${options.key} (${id})`);
      return { id };
    } catch (error) {
      this.logger.error(`Failed to create tenant: ${options.key}`, error);
      throw error;
    }
  }

  /**
   * Update a tenant
   */
  async updateTenant(
    tenantId: string,
    options: UpdateTenantOptions,
  ): Promise<void> {
    try {
      const updateData: Record<string, unknown> = {
        updatedAt: new Date(),
      };

      if (options.displayName !== undefined) {
        updateData.displayName = options.displayName;
      }
      if (options.description !== undefined) {
        updateData.description = options.description;
      }
      if (options.settings !== undefined) {
        // Merge settings with existing
        const existing = await this.getTenantById(tenantId);
        if (existing) {
          updateData.settings = {
            ...existing.settings,
            ...options.settings,
          };
        } else {
          updateData.settings = options.settings;
        }
      }
      if (options.isActive !== undefined) {
        updateData.isActive = options.isActive;
      }

      const tenantsTable = resolveTable(this.db, "flexauth_tenants") as {
        id: unknown;
      };
      await this.db
        .update(tenantsTable)
        .set(updateData)
        .where(this.eq(tenantsTable.id, tenantId))
        .returning();

      // Invalidate cache
      await this.invalidateTenantCache(tenantId);

      this.logger.info(`Tenant updated: ${tenantId}`);
    } catch (error) {
      this.logger.error(`Failed to update tenant: ${tenantId}`, error);
      throw error;
    }
  }

  /**
   * Delete a tenant (soft delete)
   */
  async deleteTenant(tenantId: string, hard = false): Promise<void> {
    try {
      // Invalidate cache before deletion
      await this.invalidateTenantCache(tenantId);

      const tenantsTable = resolveTable(this.db, "flexauth_tenants") as {
        id: unknown;
      };
      if (hard) {
        await this.db
          .delete(tenantsTable)
          .where(this.eq(tenantsTable.id, tenantId));
        this.logger.info(`Tenant hard deleted: ${tenantId}`);
      } else {
        await this.db
          .update(tenantsTable)
          .set({
            isActive: false,
            updatedAt: new Date(),
          })
          .where(this.eq(tenantsTable.id, tenantId))
          .returning();
        this.logger.info(`Tenant soft deleted: ${tenantId}`);
      }
    } catch (error) {
      this.logger.error(`Failed to delete tenant: ${tenantId}`, error);
      throw error;
    }
  }

  /**
   * Get a tenant by ID
   */
  async getTenantById(tenantId: string): Promise<TenantRecord | null> {
    try {
      const tenant = await this.db.query.tenants.findFirst({
        where: (
          t: { id: string },
          { eq }: { eq: (a: string, b: string) => boolean },
        ) => eq(t.id, tenantId),
      });

      if (!tenant) {
        return null;
      }

      return this.mapToTenantRecord(tenant);
    } catch (error) {
      this.logger.error(`Failed to get tenant: ${tenantId}`, error);
      throw error;
    }
  }

  /**
   * Get a tenant by key
   */
  async getTenantByKey(key: string): Promise<TenantRecord | null> {
    try {
      const tenant = await this.db.query.tenants.findFirst({
        where: (
          t: { key: string },
          { eq }: { eq: (a: string, b: string) => boolean },
        ) => eq(t.key, key),
      });

      if (!tenant) {
        return null;
      }

      return this.mapToTenantRecord(tenant);
    } catch (error) {
      this.logger.error(`Failed to get tenant by key: ${key}`, error);
      throw error;
    }
  }

  /**
   * Get all tenants
   */
  async getTenants(options?: {
    includeInactive?: boolean;
  }): Promise<TenantRecord[]> {
    try {
      const tenants = await this.db.query.tenants.findMany({
        where: (
          t: { isActive: boolean },
          { eq }: { eq: (a: boolean, b: boolean) => boolean },
        ) => {
          if (options?.includeInactive) {
            return undefined;
          }
          return eq(t.isActive, true);
        },
        orderBy: (
          t: { displayName: unknown },
          { asc }: { asc: (a: unknown) => unknown },
        ) => asc(t.displayName),
      });

      return tenants.map((t: unknown) => this.mapToTenantRecord(t));
    } catch (error) {
      this.logger.error("Failed to get tenants", error);
      throw error;
    }
  }

  /**
   * Get tenant statistics
   */
  async getTenantStats(tenantId: string): Promise<TenantStats> {
    try {
      // Get role count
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
        ) => and(eq(r.tenantId, tenantId), eq(r.isActive, true)),
      });

      // Get subject count (unique subjects with roles)
      const subjectRoles = await this.db.query.subjectRoles.findMany({
        where: (
          sr: { tenantId: string; isActive: boolean },
          {
            and,
            eq,
          }: {
            and: (...args: boolean[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
          },
        ) => and(eq(sr.tenantId, tenantId), eq(sr.isActive, true)),
      });

      // Count unique subjects
      const uniqueSubjects = new Set(
        subjectRoles.map((sr: unknown) => {
          const role = sr as { subjectId: string; subjectType: string };
          return `${role.subjectType}:${role.subjectId}`;
        }),
      );

      // Get super admin count
      const superAdmins = subjectRoles.filter((sr: unknown) => {
        const role = sr as { isSuperAdmin: boolean };
        return role.isSuperAdmin;
      });

      // Get permission count
      const rolePermissions = await this.db.query.rolePermissions.findMany({
        where: (
          rp: { roleId: string },
          { inArray }: { inArray: (a: string, b: string[]) => boolean },
        ) => {
          const roleIds = roles.map((r: unknown) => (r as { id: string }).id);
          return inArray(rp.roleId, roleIds);
        },
      });

      // Get last activity
      const lastAuditLog = await this.db.query.auditLogs.findFirst({
        where: (
          log: { tenantId: string },
          { eq }: { eq: (a: string, b: string) => boolean },
        ) => eq(log.tenantId, tenantId),
        orderBy: (
          log: { createdAt: unknown },
          { desc }: { desc: (a: unknown) => unknown },
        ) => desc(log.createdAt),
      });

      return {
        tenantId,
        roleCount: roles.length,
        subjectCount: uniqueSubjects.size,
        permissionCount: rolePermissions.length,
        superAdminCount: superAdmins.length,
        lastActivity: lastAuditLog
          ? (lastAuditLog as { createdAt: Date }).createdAt
          : null,
      };
    } catch (error) {
      this.logger.error(`Failed to get tenant stats: ${tenantId}`, error);
      throw error;
    }
  }

  /**
   * Update tenant settings
   */
  async updateSettings(
    tenantId: string,
    settings: Partial<TenantSettings>,
  ): Promise<void> {
    try {
      const existing = await this.getTenantById(tenantId);
      if (!existing) {
        throw new Error(`Tenant not found: ${tenantId}`);
      }

      const mergedSettings = {
        ...existing.settings,
        ...settings,
      };

      const tenantsTable = resolveTable(this.db, "flexauth_tenants") as {
        id: unknown;
      };
      await this.db
        .update(tenantsTable)
        .set({
          settings: mergedSettings,
          updatedAt: new Date(),
        })
        .where(this.eq(tenantsTable.id, tenantId))
        .returning();

      // Invalidate cache
      await this.invalidateTenantCache(tenantId);

      this.logger.info(`Tenant settings updated: ${tenantId}`);
    } catch (error) {
      this.logger.error(`Failed to update tenant settings: ${tenantId}`, error);
      throw error;
    }
  }

  /**
   * Get tenant setting value
   */
  async getSetting<K extends keyof TenantSettings>(
    tenantId: string,
    key: K,
  ): Promise<TenantSettings[K] | undefined> {
    try {
      const tenant = await this.getTenantById(tenantId);
      if (!tenant) {
        return undefined;
      }

      return tenant.settings[key];
    } catch (error) {
      this.logger.error(
        `Failed to get tenant setting: ${tenantId}/${String(key)}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Check if tenant exists and is active
   */
  async isActive(tenantId: string): Promise<boolean> {
    try {
      const tenant = await this.getTenantById(tenantId);
      return tenant?.isActive ?? false;
    } catch {
      return false;
    }
  }

  /**
   * Invalidate cache for a tenant
   */
  private async invalidateTenantCache(tenantId: string): Promise<void> {
    try {
      await this.cache.invalidatePattern(`flexauth:tenant:${tenantId}:*`);
    } catch (error) {
      this.logger.warn(`Failed to invalidate tenant cache: ${tenantId}`, error);
    }
  }

  /**
   * Map database result to TenantRecord
   */
  private mapToTenantRecord(tenant: unknown): TenantRecord {
    const t = tenant as {
      id: string;
      key: string;
      displayName: string;
      description: string | null;
      settings: TenantSettings;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    };

    return {
      id: t.id,
      key: t.key,
      displayName: t.displayName,
      description: t.description,
      settings: t.settings || {},
      isActive: t.isActive,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    };
  }
}

/**
 * Create a tenant service instance
 */
export function createTenantService(
  config: TenantServiceConfig,
): TenantService {
  return new TenantService(config);
}
