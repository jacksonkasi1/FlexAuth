/**
 * FlexAuth Drizzle Schema
 * Export all schema definitions and relations
 */

// Resources
import { resources } from "./resources";
export {
  resources,
  type ResourceInsert,
  type ResourceSelect,
} from "./resources";

// Actions
import { actions } from "./actions";
export { actions, type ActionInsert, type ActionSelect } from "./actions";

// Resource-Actions mapping
import { resourceActions } from "./resource-actions";
export {
  resourceActions,
  type ResourceActionInsert,
  type ResourceActionSelect,
} from "./resource-actions";

// Conditions
import { conditions } from "./conditions";
export {
  conditions,
  type ConditionInsert,
  type ConditionSelect,
} from "./conditions";

// Tenants
import { tenants } from "./tenants";
export {
  tenants,
  type TenantSettingsType,
  type TenantInsert,
  type TenantSelect,
} from "./tenants";

// Roles
import { roles } from "./roles";
export { roles, type RoleInsert, type RoleSelect } from "./roles";

// Role Permissions
import { rolePermissions } from "./role-permissions";
export {
  rolePermissions,
  type AppliedConditionType,
  type RolePermissionInsert,
  type RolePermissionSelect,
} from "./role-permissions";

// Subject Roles
import { subjectRoles } from "./subject-roles";
export {
  subjectRoles,
  type SubjectRoleScopeType,
  type SubjectRoleInsert,
  type SubjectRoleSelect,
} from "./subject-roles";

// Subject Permissions
import { subjectPermissions } from "./subject-permissions";
export {
  subjectPermissions,
  type SubjectConditionType,
  type SubjectPermissionInsert,
  type SubjectPermissionSelect,
} from "./subject-permissions";

// Audit Logs
import { auditLogs } from "./audit-logs";
export {
  auditLogs,
  type AuditLogInsert,
  type AuditLogSelect,
} from "./audit-logs";

// Super Admin Transfers
import { superAdminTransfers } from "./super-admin-transfers";
export {
  superAdminTransfers,
  type SuperAdminTransferInsert,
  type SuperAdminTransferSelect,
} from "./super-admin-transfers";

// Relations
import {
  resourcesRelations,
  actionsRelations,
  resourceActionsRelations,
  conditionsRelations,
  tenantsRelations,
  rolesRelations,
  rolePermissionsRelations,
  subjectRolesRelations,
  subjectPermissionsRelations,
  auditLogsRelations,
  superAdminTransfersRelations,
} from "./relations";

export {
  resourcesRelations,
  actionsRelations,
  resourceActionsRelations,
  conditionsRelations,
  tenantsRelations,
  rolesRelations,
  rolePermissionsRelations,
  subjectRolesRelations,
  subjectPermissionsRelations,
  auditLogsRelations,
  superAdminTransfersRelations,
};

/**
 * All FlexAuth tables for easy import
 */
export const flexAuthTables = {
  resources,
  actions,
  resourceActions,
  conditions,
  tenants,
  roles,
  rolePermissions,
  subjectRoles,
  subjectPermissions,
  auditLogs,
  superAdminTransfers,
} as const;

/**
 * All FlexAuth relations for easy import
 */
export const flexAuthRelations = {
  resourcesRelations,
  actionsRelations,
  resourceActionsRelations,
  conditionsRelations,
  tenantsRelations,
  rolesRelations,
  rolePermissionsRelations,
  subjectRolesRelations,
  subjectPermissionsRelations,
  auditLogsRelations,
  superAdminTransfersRelations,
} as const;
