/**
 * FlexAuth Admin Module
 * Provides administrative services for managing roles, permissions, subjects, tenants, and audit logs
 *
 * @packageDocumentation
 */

import type { DatabaseAdapter, Logger } from "@/types/config";
import type { CacheAdapter } from "@/adapters/cache-adapter";

// Import services for use in factory function
import { RoleService, createRoleService } from "./role-service";
import {
  PermissionService,
  createPermissionService,
} from "./permission-service";
import { SubjectService, createSubjectService } from "./subject-service";
import { AuditService, createAuditService } from "./audit-service";
import { TenantService, createTenantService } from "./tenant-service";

// Types
export type {
  CreateRoleOptions,
  UpdateRoleOptions,
  SetRolePermissionOptions,
  SetSubjectPermissionOptions,
  AssignRoleToSubjectOptions,
  AuditLogQueryOptions,
  CreateRoleResult,
  PermissionMatrixEntry,
  SubjectPermissionMatrix,
  RoleWithPermissions,
  SuperAdminTransferRecord,
  TenantStats,
  BatchOperationResult,
} from "./types";

// Role Service
export {
  RoleService,
  createRoleService,
  type RoleServiceConfig,
} from "./role-service";

// Permission Service
export {
  PermissionService,
  createPermissionService,
  type PermissionServiceConfig,
  type ResourceActionPair,
} from "./permission-service";

// Subject Service
export {
  SubjectService,
  createSubjectService,
  type SubjectServiceConfig,
  type SubjectRoleAssignment,
  type SubjectWithRoles,
} from "./subject-service";

// Audit Service
export {
  AuditService,
  createAuditService,
  type AuditServiceConfig,
  type AuditLogEntry,
  type AuditLogStats,
  type CreateAuditLogInput,
} from "./audit-service";

// Tenant Service
export {
  TenantService,
  createTenantService,
  type TenantServiceConfig,
  type TenantSettings,
  type CreateTenantOptions,
  type UpdateTenantOptions,
  type TenantRecord,
} from "./tenant-service";

/**
 * Admin services factory configuration
 */
export interface AdminServicesConfig {
  /** Database adapter */
  db: DatabaseAdapter;

  /** Cache adapter */
  cache: CacheAdapter;

  /** Logger instance */
  logger: Logger;
}

/**
 * Admin services bundle
 */
export interface AdminServices {
  /** Role management service */
  roles: RoleService;

  /** Permission management service */
  permissions: PermissionService;

  /** Subject management service */
  subjects: SubjectService;

  /** Audit log service */
  audit: AuditService;

  /** Tenant management service */
  tenants: TenantService;
}

/**
 * Create all admin services with shared configuration
 *
 * @example
 * ```typescript
 * import { createAdminServices } from '@flexauth/core/admin';
 *
 * const admin = createAdminServices({
 *   db: drizzleInstance,
 *   cache: redisAdapter,
 *   logger: console,
 * });
 *
 * // Use services
 * const role = await admin.roles.createRole(tenantId, { key: 'editor', displayName: 'Editor' });
 * await admin.permissions.setRolePermission(role.id, 'document', 'edit', { isAllowed: true });
 * await admin.subjects.assignRole(userId, role.id, tenantId);
 * ```
 */
export function createAdminServices(
  config: AdminServicesConfig,
): AdminServices {
  return {
    roles: createRoleService(config),
    permissions: createPermissionService(config),
    subjects: createSubjectService(config),
    audit: createAuditService({ db: config.db, logger: config.logger }),
    tenants: createTenantService(config),
  };
}
