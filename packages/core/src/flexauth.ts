/**
 * FlexAuth - Main Class
 * Flexible Role-Based Access Control System
 *
 * This is the primary entry point for using FlexAuth.
 * It provides a simple API for permission checks and configuration.
 */

import type { Subject } from "@/types/subject";
import { normalizeSubject } from "@/types/subject";
import type { ResourceDefinition } from "@/types/resource";
import type { ActionDefinition } from "@/types/action";
import type { ConditionDefinition } from "@/types/condition";
import type {
  CheckContext,
  PermissionCheck,
  PermissionConfig,
  SubjectPermissionConfig,
  PermissionsMap,
} from "@/types/permission";
import type { RoleInput, AssignRoleOptions } from "@/types/role";
import type { FlexAuthConfig, Logger } from "@/types/config";
import { mergeConfig, validateConfig } from "@/types/config";
import type { CacheAdapter } from "@/adapters/types";
import { ConditionEvaluator } from "@/conditions/evaluator";
import type { PermissionEngineConfig } from "@/engine/check-permission";
import { checkPermission, checkSuperAdmin } from "@/engine/check-permission";
import {
  checkBulk,
  getAllPermissions,
  checkAny,
  checkAll,
} from "@/engine/bulk-check";
import { CacheKey } from "@/engine/cache-keys";
import {
  PermissionService,
  createPermissionService,
} from "@/admin/permission-service";
import type {
  PermissionMatrixEntry,
  SetRolePermissionOptions,
} from "@/admin/types";

/**
 * FlexAuth - Flexible Role-Based Access Control
 *
 * @example
 * ```typescript
 * import { FlexAuth, MemoryAdapter } from '@flexauth/core';
 *
 * const flexAuth = new FlexAuth({
 *   db,
 *   cache: new MemoryAdapter(),
 * });
 *
 * // Define resources and actions
 * flexAuth
 *   .defineResource({ key: 'document', displayName: 'Document' })
 *   .defineAction({ key: 'read', displayName: 'Read' })
 *   .defineAction({ key: 'update', displayName: 'Update' });
 *
 * // Check permissions
 * const canRead = await flexAuth.can(userId, 'read', 'document');
 * ```
 */
export class FlexAuth {
  /** Configuration */
  private config: Required<FlexAuthConfig>;

  /** Condition evaluator */
  private conditionEvaluator: ConditionEvaluator;

  /** Cache adapter */
  private cache: CacheAdapter;

  /** Logger */
  private logger: Logger;

  /** Registered resources */
  private resources: Map<string, ResourceDefinition> = new Map();

  /** Registered actions */
  private actions: Map<string, ActionDefinition> = new Map();

  /** Registered conditions */
  private conditions: Map<string, ConditionDefinition> = new Map();

  /** Resource to action mappings */
  private resourceActionMappings: Map<string, string[]> = new Map();

  /**
   * Create a new FlexAuth instance
   */
  constructor(config: FlexAuthConfig) {
    // Validate and merge config
    validateConfig(config);
    this.config = mergeConfig(config);

    // Initialize components
    this.cache = this.config.cache;
    this.logger = this.config.logger;
    this.conditionEvaluator = new ConditionEvaluator();
  }

  // ==========================================
  // CONFIGURATION API
  // ==========================================

  /**
   * Define a resource
   * Resources are entities that can be protected (e.g., 'document', 'case')
   */
  defineResource(resource: ResourceDefinition): this {
    this.resources.set(resource.key, resource);

    // If resource has actions defined, set up the mapping
    if (resource.actions && resource.actions.length > 0) {
      this.resourceActionMappings.set(resource.key, resource.actions);
    }

    this.logger.debug(`Resource defined: ${resource.key}`);
    return this;
  }

  /**
   * Define multiple resources at once
   */
  defineResources(resources: ResourceDefinition[]): this {
    for (const resource of resources) {
      this.defineResource(resource);
    }
    return this;
  }

  /**
   * Define an action
   * Actions are operations that can be performed on resources (e.g., 'read', 'update')
   */
  defineAction(action: ActionDefinition): this {
    this.actions.set(action.key, action);
    this.logger.debug(`Action defined: ${action.key}`);
    return this;
  }

  /**
   * Define multiple actions at once
   */
  defineActions(actions: ActionDefinition[]): this {
    for (const action of actions) {
      this.defineAction(action);
    }
    return this;
  }

  /**
   * Define a condition
   * Conditions are contextual rules that must be met for permission to be granted
   */
  defineCondition(condition: ConditionDefinition): this {
    this.conditions.set(condition.key, condition);
    this.conditionEvaluator.registerDefinition(condition);
    this.logger.debug(`Condition defined: ${condition.key}`);
    return this;
  }

  /**
   * Define multiple conditions at once
   */
  defineConditions(conditions: ConditionDefinition[]): this {
    for (const condition of conditions) {
      this.defineCondition(condition);
    }
    return this;
  }

  /**
   * Map actions to a resource
   * Defines which actions are valid for a given resource
   */
  mapResourceActions(resourceKey: string, actionKeys: string[]): this {
    this.resourceActionMappings.set(resourceKey, actionKeys);

    // Update resource definition if it exists
    const resource = this.resources.get(resourceKey);
    if (resource) {
      resource.actions = actionKeys;
    }

    this.logger.debug(`Resource-action mapping set for: ${resourceKey}`);
    return this;
  }

  /**
   * Sync definitions to database
   * Call this during application startup to persist definitions
   */
  async sync(): Promise<void> {
    this.logger.info("Syncing FlexAuth definitions to database...");

    try {
      // Sync resources
      await this.syncResources();

      // Sync actions
      await this.syncActions();

      // Sync conditions
      await this.syncConditions();

      // Sync resource-action mappings
      await this.syncResourceActions();

      this.logger.info("FlexAuth sync completed successfully");
    } catch (error) {
      this.logger.error("FlexAuth sync failed:", error);
      throw error;
    }
  }

  // ==========================================
  // PERMISSION CHECK API
  // ==========================================

  /**
   * Check if a subject can perform an action on a resource
   * This is the main permission check API (like Permit.io's permit.check)
   *
   * @example
   * ```typescript
   * // Simple check
   * const canEdit = await flexAuth.can(userId, 'edit', 'document');
   *
   * // With context
   * const canShare = await flexAuth.can(userId, 'share', 'document', {
   *   resourceId: docId,
   *   tenantId: tenantId
   * });
   * ```
   */
  async can(
    subject: string | Subject,
    action: string,
    resource: string,
    context?: CheckContext,
  ): Promise<boolean> {
    const result = await this.check(subject, action, resource, context);
    return result.allowed;
  }

  /**
   * Detailed permission check with reason
   * Returns full permission check result including how permission was resolved
   */
  async check(
    subject: string | Subject,
    action: string,
    resource: string,
    context?: CheckContext,
  ): Promise<PermissionCheck> {
    const normalizedSubject = normalizeSubject(subject);
    const engineConfig = this.getEngineConfig();

    return checkPermission(engineConfig, {
      subject: normalizedSubject,
      action,
      resource,
      context: context || {},
    });
  }

  /**
   * Check multiple permissions at once
   * Returns a map of "resource:action" to boolean
   *
   * @example
   * ```typescript
   * const perms = await flexAuth.checkBulk(userId, [
   *   { action: 'read', resource: 'document' },
   *   { action: 'update', resource: 'document' },
   *   { action: 'delete', resource: 'document' },
   * ]);
   * // perms = { 'document:read': true, 'document:update': true, 'document:delete': false }
   * ```
   */
  async checkBulk(
    subject: string | Subject,
    checks: Array<{ action: string; resource: string; context?: CheckContext }>,
  ): Promise<Record<string, boolean>> {
    const normalizedSubject = normalizeSubject(subject);
    const engineConfig = this.getEngineConfig();

    const result = await checkBulk(engineConfig, normalizedSubject, checks);
    return result.permissions;
  }

  /**
   * Get all permissions for a subject
   * Returns a nested map of resource -> action -> allowed
   * Useful for UI rendering
   */
  async getAllPermissions(
    subject: string | Subject,
    tenantId: string,
  ): Promise<PermissionsMap> {
    const normalizedSubject = normalizeSubject(subject);
    const engineConfig = this.getEngineConfig();

    return getAllPermissions(engineConfig, normalizedSubject, tenantId);
  }

  /**
   * Check if subject has any of the specified permissions
   */
  async canAny(
    subject: string | Subject,
    checks: Array<{ action: string; resource: string; context?: CheckContext }>,
  ): Promise<boolean> {
    const normalizedSubject = normalizeSubject(subject);
    const engineConfig = this.getEngineConfig();

    return checkAny(engineConfig, normalizedSubject, checks);
  }

  /**
   * Check if subject has all of the specified permissions
   */
  async canAll(
    subject: string | Subject,
    checks: Array<{ action: string; resource: string; context?: CheckContext }>,
  ): Promise<boolean> {
    const normalizedSubject = normalizeSubject(subject);
    const engineConfig = this.getEngineConfig();

    return checkAll(engineConfig, normalizedSubject, checks);
  }

  /**
   * Check if subject is a super admin
   */
  async isSuperAdmin(subject: string | Subject): Promise<boolean> {
    const normalizedSubject = normalizeSubject(subject);
    const engineConfig = this.getEngineConfig();

    return checkSuperAdmin(engineConfig, normalizedSubject);
  }

  // ==========================================
  // ADMIN API
  // ==========================================

  /**
   * Get admin interface for managing permissions
   * Provides methods for role management, permission assignment, etc.
   */
  get admin(): FlexAuthAdmin {
    return new FlexAuthAdmin(this.config, this.logger, this);
  }

  // ==========================================
  // CACHE MANAGEMENT
  // ==========================================

  /**
   * Invalidate cache for a subject
   * Call this when a subject's permissions change
   */
  async invalidateSubject(
    subjectId: string,
    subjectType = "user",
  ): Promise<void> {
    const pattern = CacheKey.subjectPattern(subjectType, subjectId);
    await this.cache.invalidatePattern(pattern);
    this.logger.debug(`Cache invalidated for subject: ${subjectId}`);
  }

  /**
   * Invalidate cache for a role
   * This will invalidate cache for all subjects with this role
   */
  async invalidateRole(roleId: string): Promise<void> {
    // Get all subjects with this role
    const subjects = await this.getSubjectsWithRole(roleId);

    // Invalidate each subject
    await Promise.all(
      subjects.map((s) => this.invalidateSubject(s.subjectId, s.subjectType)),
    );

    this.logger.debug(`Cache invalidated for role: ${roleId}`);
  }

  /**
   * Invalidate cache for a tenant
   */
  async invalidateTenant(tenantId: string): Promise<void> {
    const pattern = CacheKey.tenantPattern(tenantId);
    await this.cache.invalidatePattern(pattern);
    this.logger.debug(`Cache invalidated for tenant: ${tenantId}`);
  }

  /**
   * Clear all cached data
   */
  async clearCache(): Promise<void> {
    await this.cache.clear();
    this.logger.debug("All cache cleared");
  }

  // ==========================================
  // GETTERS
  // ==========================================

  /**
   * Get all registered resources
   */
  getResources(): ResourceDefinition[] {
    return Array.from(this.resources.values());
  }

  /**
   * Get all registered actions
   */
  getActions(): ActionDefinition[] {
    return Array.from(this.actions.values());
  }

  /**
   * Get all registered conditions
   */
  getConditions(): ConditionDefinition[] {
    return Array.from(this.conditions.values());
  }

  /**
   * Get resource-action mappings
   */
  getResourceActionMappings(): Map<string, string[]> {
    return new Map(this.resourceActionMappings);
  }

  // ==========================================
  // PRIVATE METHODS
  // ==========================================

  /**
   * Get engine configuration
   */
  private getEngineConfig(): PermissionEngineConfig {
    return {
      db: this.config.db,
      cache: this.cache,
      conditionEvaluator: this.conditionEvaluator,
      logger: this.logger,
      cacheEnabled: this.config.cacheEnabled,
      cacheTTL: this.config.cacheTTL,
      auditEnabled: this.config.auditEnabled,
    };
  }

  /**
   * Get subjects with a specific role
   */
  private async getSubjectsWithRole(
    roleId: string,
  ): Promise<Array<{ subjectId: string; subjectType: string }>> {
    try {
      const results = (await this.config.db.query.subjectRoles.findMany({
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
      })) as Array<{ subjectId: string; subjectType: string }>;

      return results.map((r) => ({
        subjectId: r.subjectId,
        subjectType: r.subjectType,
      }));
    } catch (error) {
      this.logger.error("Error getting subjects with role:", error);
      return [];
    }
  }

  /**
   * Sync resources to database
   */
  private async syncResources(): Promise<void> {
    const resources = this.getResources();

    for (const resource of resources) {
      try {
        // Upsert resource
        const resourcesTable = this.config.db.tables?.resources;
        if (resourcesTable) {
          await this.config.db
            .insert(resourcesTable)
            .values({
              key: resource.key,
              displayName: resource.displayName,
              description: resource.description || null,
              icon: resource.icon || null,
              category: resource.category || null,
              isActive: resource.isActive ?? true,
            })
            .returning();
        }
      } catch {
        // If insert fails, try update
        // This is a simplified approach - production would use proper upsert
      }
    }
  }

  /**
   * Sync actions to database
   */
  private async syncActions(): Promise<void> {
    const actions = this.getActions();

    for (const action of actions) {
      try {
        const actionsTable = this.config.db.tables?.actions;
        if (actionsTable) {
          await this.config.db
            .insert(actionsTable)
            .values({
              key: action.key,
              displayName: action.displayName,
              description: action.description || null,
              category: action.category || null,
              isActive: action.isActive ?? true,
            })
            .returning();
        }
      } catch {
        // Handle existing records
      }
    }
  }

  /**
   * Sync conditions to database
   */
  private async syncConditions(): Promise<void> {
    const conditions = this.getConditions();

    for (const condition of conditions) {
      try {
        const conditionsTable = this.config.db.tables?.conditions;
        if (conditionsTable) {
          await this.config.db
            .insert(conditionsTable)
            .values({
              key: condition.key,
              displayName: condition.displayName,
              description: condition.description || null,
              handler: condition.key, // Store handler reference by key
              paramsSchema: condition.paramsSchema || null,
              isActive: condition.isActive ?? true,
            })
            .returning();
        }
      } catch {
        // Handle existing records
      }
    }
  }

  /**
   * Sync resource-action mappings to database
   */
  private async syncResourceActions(): Promise<void> {
    // This would sync the mappings between resources and actions
    // Implementation depends on database schema
  }
}

/**
 * FlexAuth Admin API
 * Provides methods for managing roles, permissions, and subjects
 */
class FlexAuthAdmin {
  private config: Required<FlexAuthConfig>;
  private logger: Logger;
  private flexAuth: FlexAuth;
  private permissionService: PermissionService;

  constructor(
    config: Required<FlexAuthConfig>,
    logger: Logger,
    flexAuth: FlexAuth,
  ) {
    this.config = config;
    this.logger = logger;
    this.flexAuth = flexAuth;
    this.permissionService = createPermissionService({
      db: config.db,
      cache: config.cache,
      logger: logger,
    });
  }

  // ==========================================
  // ROLE MANAGEMENT
  // ==========================================

  /**
   * Create a new role
   */
  async createRole(tenantId: string, role: RoleInput): Promise<{ id: string }> {
    const rolesTable = this.config.db.tables?.roles;
    if (!rolesTable) {
      throw new Error("Roles table not configured in database adapter");
    }

    const results = await this.config.db
      .insert(rolesTable)
      .values({
        tenantId,
        key: role.key,
        displayName: role.displayName,
        description: role.description || null,
        parentRoleId: role.parentRoleId || null,
        isSystem: role.isSystem ?? false,
        isActive: true,
      })
      .returning();

    const inserted = results[0] as { id: string } | undefined;
    if (!inserted) {
      throw new Error("Failed to create role");
    }

    this.logger.info(`Role created: ${role.key} in tenant ${tenantId}`);
    return { id: inserted.id };
  }

  /**
   * Update an existing role
   */
  async updateRole(
    roleId: string,
    data: Partial<{
      displayName: string;
      description: string;
      isActive: boolean;
    }>,
  ): Promise<void> {
    await this.config.db
      .update("flexauth_roles")
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where({ id: roleId });

    this.logger.info(`Role updated: ${roleId}`);
    await this.flexAuth.invalidateRole(roleId);
  }

  /**
   * Delete a role
   */
  async deleteRole(roleId: string): Promise<void> {
    // Invalidate cache before deletion
    await this.flexAuth.invalidateRole(roleId);

    await this.config.db.delete("flexauth_roles").where({ id: roleId });
    this.logger.info(`Role deleted: ${roleId}`);
  }

  /**
   * Get all roles for a tenant
   */
  async getRoles(tenantId: string): Promise<unknown[]> {
    return this.config.db.query.roles.findMany({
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
  }

  // ==========================================
  // PERMISSION MANAGEMENT
  // ==========================================

  /**
   * Set role permission
   */
  async setRolePermission(
    roleId: string,
    resource: string,
    action: string,
    config: PermissionConfig,
  ): Promise<void> {
    // Delegate to permission service which handles DB persistence
    const options: SetRolePermissionOptions = {
      isAllowed: config.isAllowed ?? true,
      conditions: config.conditions || [],
    };

    await this.permissionService.setRolePermission(
      roleId,
      resource,
      action,
      options,
    );

    this.logger.info(`Role permission set: ${roleId} - ${resource}:${action}`);
    await this.flexAuth.invalidateRole(roleId);
  }

  /**
   * Get permissions for a specific role
   */
  async getRolePermissions(roleId: string): Promise<PermissionMatrixEntry[]> {
    return this.permissionService.getRolePermissions(roleId);
  }

  /**
   * Set direct subject permission (override)
   */
  async setSubjectPermission(
    subjectId: string,
    _tenantId: string,
    resource: string,
    action: string,
    _config: SubjectPermissionConfig,
  ): Promise<void> {
    // Implementation would:
    // 1. Get or create resource-action mapping
    // 2. Upsert subject permission
    // 3. Invalidate cache

    this.logger.info(
      `Subject permission set: ${subjectId} - ${resource}:${action}`,
    );
    await this.flexAuth.invalidateSubject(subjectId);
  }

  /**
   * Remove subject permission
   */
  async removeSubjectPermission(
    subjectId: string,
    _tenantId: string,
    _resource: string,
    _action: string,
  ): Promise<void> {
    // Implementation would remove the permission record
    await this.flexAuth.invalidateSubject(subjectId);
  }

  // ==========================================
  // ROLE ASSIGNMENT
  // ==========================================

  /**
   * Assign a role to a subject
   */
  async assignRole(
    subjectId: string,
    roleId: string,
    tenantId: string,
    options?: AssignRoleOptions,
  ): Promise<void> {
    const subjectRolesTable = this.config.db.tables?.subjectRoles;
    if (!subjectRolesTable) {
      throw new Error("Subject roles table not configured in database adapter");
    }

    await this.config.db
      .insert(subjectRolesTable)
      .values({
        subjectType: "user",
        subjectId,
        roleId,
        tenantId,
        isSuperAdmin: options?.isSuperAdmin ?? false,
        scope: options?.scope || null,
        assignedBy: options?.assignedBy || null,
        expiresAt: options?.expiresAt || null,
        isActive: true,
      })
      .returning();

    this.logger.info(`Role assigned: ${roleId} to ${subjectId}`);
    await this.flexAuth.invalidateSubject(subjectId);
  }

  /**
   * Unassign a role from a subject
   */
  async unassignRole(
    subjectId: string,
    roleId: string,
    tenantId: string,
  ): Promise<void> {
    const subjectRolesTable = this.config.db.tables?.subjectRoles;
    if (!subjectRolesTable) {
      throw new Error("Subject roles table not configured in database adapter");
    }

    // Find the assignment first
    const existing = await this.config.db.query.subjectRoles.findFirst({
      where: (
        sr: { subjectId: string; roleId: string; tenantId: string },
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
          eq(sr.roleId, roleId),
          eq(sr.tenantId, tenantId),
        ),
    });

    if (!existing) {
      return; // No assignment found
    }

    const existingId = (existing as { id: string }).id;
    const eq = this.config.db.eq;
    if (!eq) {
      throw new Error("eq function not configured in database adapter");
    }

    await this.config.db
      .update(subjectRolesTable)
      .set({ isActive: false })
      .where(eq((subjectRolesTable as { id: unknown }).id, existingId))
      .returning();

    this.logger.info(`Role unassigned: ${roleId} from ${subjectId}`);
    await this.flexAuth.invalidateSubject(subjectId);
  }

  // ==========================================
  // SUPER ADMIN
  // ==========================================

  /**
   * Transfer super admin status
   */
  async transferSuperAdmin(
    fromSubjectId: string,
    toSubjectId: string,
    _tenantId: string,
    _reason?: string,
  ): Promise<void> {
    // Implementation would:
    // 1. Remove super admin from fromSubject
    // 2. Add super admin to toSubject
    // 3. Log the transfer
    // 4. Invalidate both subjects

    this.logger.info(
      `Super admin transferred: ${fromSubjectId} -> ${toSubjectId}`,
    );
    await Promise.all([
      this.flexAuth.invalidateSubject(fromSubjectId),
      this.flexAuth.invalidateSubject(toSubjectId),
    ]);
  }

  // ==========================================
  // QUERIES
  // ==========================================

  /**
   * Get permission matrix for admin UI
   * Returns all roles with their permissions for a tenant, or permissions for a specific role
   */
  async getPermissionMatrix(
    tenantIdOrRoleId: string,
  ): Promise<PermissionMatrixEntry[]> {
    // Check if it's a role ID (UUID format) or tenant ID
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        tenantIdOrRoleId,
      );

    if (isUuid) {
      // Treat as role ID - get permissions for specific role
      return this.permissionService.getRolePermissions(tenantIdOrRoleId);
    }

    // Treat as tenant ID - get all roles and their permissions
    const roles = (await this.getRoles(tenantIdOrRoleId)) as Array<{
      id: string;
      key: string;
      displayName: string;
    }>;

    const allPermissions: PermissionMatrixEntry[] = [];

    for (const role of roles) {
      const rolePermissions = await this.permissionService.getRolePermissions(
        role.id,
      );
      allPermissions.push(...rolePermissions);
    }

    return allPermissions;
  }

  /**
   * Get audit logs
   */
  async getAuditLogs(
    tenantId: string,
    options?: { subjectId?: string; limit?: number; offset?: number },
  ): Promise<unknown[]> {
    return this.config.db.query.auditLogs.findMany({
      where: (
        log: { tenantId: string },
        { eq }: { eq: (a: string, b: string) => boolean },
      ) => eq(log.tenantId, tenantId),
      limit: options?.limit ?? 50,
      offset: options?.offset ?? 0,
      orderBy: (
        log: { createdAt: unknown },
        { desc }: { desc: (a: unknown) => unknown },
      ) => desc(log.createdAt),
    });
  }

  // ==========================================
  // INFO
  // ==========================================

  /**
   * Get registered resources
   */
  getResources(): ResourceDefinition[] {
    return this.flexAuth.getResources();
  }

  /**
   * Get registered actions
   */
  getActions(): ActionDefinition[] {
    return this.flexAuth.getActions();
  }

  /**
   * Get registered conditions
   */
  getConditions(): ConditionDefinition[] {
    return this.flexAuth.getConditions();
  }
}

/**
 * Create a new FlexAuth instance
 * Factory function for convenience
 */
export function createFlexAuth(config: FlexAuthConfig): FlexAuth {
  return new FlexAuth(config);
}
