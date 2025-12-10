/**
 * Role represents a named set of permissions
 * Roles are tenant-specific and can inherit from parent roles
 */

import type { AppliedCondition } from './condition';

/**
 * Role definition input - used when creating/updating roles
 */
export interface RoleInput {
  /** Unique key for the role within the tenant (e.g., 'admin', 'doctor') */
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
 * Role stored in database
 */
export interface Role {
  id: string;
  tenantId: string;
  key: string;
  displayName: string;
  description: string | null;
  parentRoleId: string | null;
  isSystem: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Role with its permissions loaded
 */
export interface RoleWithPermissions extends Role {
  permissions: RolePermissionEntry[];
}

/**
 * Role permission entry
 */
export interface RolePermissionEntry {
  resourceKey: string;
  actionKey: string;
  isAllowed: boolean;
  conditions: AppliedCondition[];
}

/**
 * Subject-Role assignment
 */
export interface SubjectRole {
  id: string;
  subjectType: string;
  subjectId: string;
  roleId: string;
  tenantId: string;
  isSuperAdmin: boolean;
  scope: SubjectRoleScope | null;
  assignedBy: string | null;
  assignedAt: Date;
  expiresAt: Date | null;
  isActive: boolean;
}

/**
 * Scope for subject-role assignment
 */
export interface SubjectRoleScope {
  /** Department-level scope */
  departmentId?: string;

  /** Any additional scope attributes */
  [key: string]: unknown;
}

/**
 * Options for assigning a role to a subject
 */
export interface AssignRoleOptions {
  /** Whether this subject is a super admin */
  isSuperAdmin?: boolean;

  /** Scope for the role assignment */
  scope?: SubjectRoleScope;

  /** Who assigned this role */
  assignedBy?: string;

  /** When this assignment expires */
  expiresAt?: Date;
}

/**
 * Create a role input with defaults
 */
export function createRoleInput(
  key: string,
  displayName: string,
  options?: Partial<Omit<RoleInput, 'key' | 'displayName'>>
): RoleInput {
  return {
    key,
    displayName,
    description: options?.description,
    parentRoleId: options?.parentRoleId,
    isSystem: options?.isSystem ?? false,
  };
}

/**
 * Validate role key format
 * Must be lowercase, alphanumeric with underscores, no spaces
 */
export function isValidRoleKey(key: string): boolean {
  return /^[a-z][a-z0-9_]*$/.test(key);
}

/**
 * Check if value is a valid RoleInput
 */
export function isRoleInput(value: unknown): value is RoleInput {
  return (
    typeof value === 'object' &&
    value !== null &&
    'key' in value &&
    typeof (value as RoleInput).key === 'string' &&
    'displayName' in value &&
    typeof (value as RoleInput).displayName === 'string'
  );
}

/**
 * Check if a role assignment is expired
 */
export function isRoleAssignmentExpired(expiresAt: Date | null | undefined): boolean {
  if (!expiresAt) return false;
  return new Date() > expiresAt;
}

/**
 * Check if role has a parent (for inheritance)
 */
export function hasParentRole(role: Role): boolean {
  return role.parentRoleId !== null;
}
