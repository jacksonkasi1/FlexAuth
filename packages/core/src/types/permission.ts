/**
 * Permission represents the authorization state for a resource-action pair
 * Permissions can be assigned to roles or directly to subjects
 */

import type { AppliedCondition } from './condition';
import type { Subject } from './subject';

/**
 * How the permission was resolved
 */
export type PermissionResolvedBy =
  | 'super_admin'
  | 'subject_permission'
  | 'role_permission'
  | 'inherited_permission'
  | 'condition_failed'
  | 'default_deny'
  | 'invalid_action';

/**
 * Permission check result - returned from permission checks
 */
export interface PermissionCheck {
  /** Whether the action is allowed */
  allowed: boolean;

  /** Human-readable reason for the decision */
  reason?: string;

  /** How the permission was resolved */
  resolvedBy?: PermissionResolvedBy;

  /** The role that granted the permission (if applicable) */
  role?: string;

  /** The condition that failed (if applicable) */
  condition?: string;
}

/**
 * Context provided during permission checks
 */
export interface CheckContext {
  /** Tenant ID for multi-tenant systems */
  tenantId?: string;

  /** Resource instance ID being accessed */
  resourceId?: string;

  /** IP address of the requester */
  ipAddress?: string;

  /** User agent of the requester */
  userAgent?: string;

  /** Any additional context data for condition evaluation */
  [key: string]: unknown;
}

/**
 * Permission check request - internal representation
 */
export interface CheckRequest {
  /** Subject requesting access */
  subject: Subject;

  /** Action being performed */
  action: string;

  /** Resource being accessed */
  resource: string;

  /** Additional context for evaluation */
  context: CheckContext;
}

/**
 * Permission configuration for setting permissions
 */
export interface PermissionConfig {
  /** Whether the permission is allowed */
  isAllowed: boolean;

  /** Conditions that must be met */
  conditions?: AppliedCondition[];
}

/**
 * Subject permission configuration (for direct user overrides)
 */
export interface SubjectPermissionConfig extends PermissionConfig {
  /** Who granted this permission */
  grantedBy?: string;

  /** Reason for granting/denying */
  reason?: string;

  /** When this permission expires */
  expiresAt?: Date;
}

/**
 * Role permission - stored permission for a role
 */
export interface RolePermission {
  id: string;
  roleId: string;
  resourceActionId: string;
  isAllowed: boolean;
  conditions: AppliedCondition[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Subject permission - direct permission override for a subject
 */
export interface SubjectPermission {
  id: string;
  subjectType: string;
  subjectId: string;
  tenantId: string;
  resourceActionId: string;
  isAllowed: boolean;
  conditions: AppliedCondition[];
  grantedBy: string | null;
  reason: string | null;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date | null;
}

/**
 * Resource-Action mapping - defines which actions apply to which resources
 */
export interface ResourceAction {
  id: string;
  resourceId: string;
  actionId: string;
  availableConditions: string[];
  defaultCondition: string | null;
  isActive: boolean;
  createdAt: Date;
}

/**
 * Permissions map - used for bulk permission responses
 */
export type PermissionsMap = Record<string, Record<string, boolean>>;

/**
 * Create a permission check result for allowed
 */
export function permissionAllowed(
  resolvedBy: PermissionResolvedBy,
  options?: { reason?: string; role?: string }
): PermissionCheck {
  return {
    allowed: true,
    resolvedBy,
    reason: options?.reason,
    role: options?.role,
  };
}

/**
 * Create a permission check result for denied
 */
export function permissionDenied(
  resolvedBy: PermissionResolvedBy,
  reason: string,
  options?: { condition?: string }
): PermissionCheck {
  return {
    allowed: false,
    resolvedBy,
    reason,
    condition: options?.condition,
  };
}

/**
 * Default denied permission result
 */
export function defaultDeny(): PermissionCheck {
  return {
    allowed: false,
    resolvedBy: 'default_deny',
    reason: "You don't have permission to perform this action. Please contact your Admin.",
  };
}

/**
 * Check if a permission is expired
 */
export function isPermissionExpired(expiresAt: Date | null | undefined): boolean {
  if (!expiresAt) return false;
  return new Date() > expiresAt;
}
