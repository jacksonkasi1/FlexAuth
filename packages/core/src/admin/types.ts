/**
 * FlexAuth Admin Types
 * Type definitions for admin operations
 */

import type { AppliedCondition } from '@/types/condition';
import type { SubjectRoleScope } from '@/types/role';

/**
 * Options for creating a role
 */
export interface CreateRoleOptions {
  /** Unique role key within the tenant */
  key: string;

  /** Human-readable display name */
  displayName: string;

  /** Optional description */
  description?: string;

  /** Parent role ID for inheritance */
  parentRoleId?: string;

  /** Whether this is a system role (cannot be deleted) */
  isSystem?: boolean;
}

/**
 * Options for updating a role
 */
export interface UpdateRoleOptions {
  /** Human-readable display name */
  displayName?: string;

  /** Optional description */
  description?: string;

  /** Parent role ID for inheritance */
  parentRoleId?: string | null;

  /** Whether the role is active */
  isActive?: boolean;
}

/**
 * Options for setting a role permission
 */
export interface SetRolePermissionOptions {
  /** Whether the permission is allowed */
  isAllowed: boolean;

  /** Conditions that must be met */
  conditions?: AppliedCondition[];
}

/**
 * Options for setting a subject permission
 */
export interface SetSubjectPermissionOptions {
  /** Whether the permission is allowed */
  isAllowed: boolean;

  /** Conditions that must be met */
  conditions?: AppliedCondition[];

  /** Expiration date for the permission */
  expiresAt?: Date;

  /** Reason for granting/denying the permission */
  reason?: string;

  /** Who granted this permission */
  grantedBy?: string;
}

/**
 * Options for assigning a role to a subject
 */
export interface AssignRoleToSubjectOptions {
  /** Subject type (default: 'user') */
  subjectType?: string;

  /** Whether this grants super admin status */
  isSuperAdmin?: boolean;

  /** Scope restriction for the role */
  scope?: SubjectRoleScope;

  /** Who assigned this role */
  assignedBy?: string;

  /** Expiration date for the role assignment */
  expiresAt?: Date;
}

/**
 * Options for querying audit logs
 */
export interface AuditLogQueryOptions {
  /** Filter by subject ID */
  subjectId?: string;

  /** Filter by subject type */
  subjectType?: string;

  /** Filter by resource */
  resource?: string;

  /** Filter by action */
  action?: string;

  /** Filter by decision (allowed/denied) */
  decision?: 'allowed' | 'denied';

  /** Start date for the query */
  startDate?: Date;

  /** End date for the query */
  endDate?: Date;

  /** Number of results to return */
  limit?: number;

  /** Offset for pagination */
  offset?: number;

  /** Order by field */
  orderBy?: 'createdAt' | 'subjectId' | 'resource' | 'action';

  /** Order direction */
  orderDirection?: 'asc' | 'desc';
}

/**
 * Result of a role creation
 */
export interface CreateRoleResult {
  /** The created role ID */
  id: string;

  /** The role key */
  key: string;
}

/**
 * Permission matrix entry for admin UI
 */
export interface PermissionMatrixEntry {
  /** Resource key */
  resource: string;

  /** Action key */
  action: string;

  /** Whether the permission is allowed */
  isAllowed: boolean;

  /** Conditions applied */
  conditions: AppliedCondition[];

  /** Source of the permission (role name or 'direct') */
  source: string;

  /** Source type */
  sourceType: 'role' | 'direct' | 'inherited';
}

/**
 * Permission matrix for a subject
 */
export interface SubjectPermissionMatrix {
  /** Subject ID */
  subjectId: string;

  /** Subject type */
  subjectType: string;

  /** Tenant ID */
  tenantId: string;

  /** Whether the subject is a super admin */
  isSuperAdmin: boolean;

  /** Roles assigned to the subject */
  roles: Array<{
    id: string;
    key: string;
    displayName: string;
  }>;

  /** Permission matrix entries */
  permissions: PermissionMatrixEntry[];
}

/**
 * Role with permission details for admin UI
 */
export interface RoleWithPermissions {
  /** Role ID */
  id: string;

  /** Role key */
  key: string;

  /** Display name */
  displayName: string;

  /** Description */
  description: string | null;

  /** Parent role ID */
  parentRoleId: string | null;

  /** Whether this is a system role */
  isSystem: boolean;

  /** Whether the role is active */
  isActive: boolean;

  /** Permissions assigned to this role */
  permissions: Array<{
    resource: string;
    action: string;
    isAllowed: boolean;
    conditions: AppliedCondition[];
  }>;

  /** Number of subjects assigned to this role */
  subjectCount: number;

  /** Created timestamp */
  createdAt: Date;

  /** Updated timestamp */
  updatedAt: Date;
}

/**
 * Super admin transfer record
 */
export interface SuperAdminTransferRecord {
  /** Transfer ID */
  id: string;

  /** Tenant ID */
  tenantId: string;

  /** Previous super admin subject ID */
  fromSubjectId: string;

  /** New super admin subject ID */
  toSubjectId: string;

  /** Reason for transfer */
  reason: string | null;

  /** Who initiated the transfer */
  transferredBy: string;

  /** Transfer timestamp */
  createdAt: Date;
}

/**
 * Tenant statistics for admin dashboard
 */
export interface TenantStats {
  /** Tenant ID */
  tenantId: string;

  /** Number of roles */
  roleCount: number;

  /** Number of subjects with roles */
  subjectCount: number;

  /** Number of permission rules */
  permissionCount: number;

  /** Number of super admins */
  superAdminCount: number;

  /** Last activity timestamp */
  lastActivity: Date | null;
}

/**
 * Batch operation result
 */
export interface BatchOperationResult {
  /** Number of successful operations */
  success: number;

  /** Number of failed operations */
  failed: number;

  /** Error details for failed operations */
  errors: Array<{
    index: number;
    error: string;
  }>;
}
