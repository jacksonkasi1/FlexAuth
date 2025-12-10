/**
 * FlexAuth Drizzle Integration
 * Database schema, types, and utilities for FlexAuth with Drizzle ORM
 *
 * @packageDocumentation
 */

// Export all schema definitions
export {
  // Tables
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

  // Type exports
  type ResourceInsert,
  type ResourceSelect,
  type ActionInsert,
  type ActionSelect,
  type ResourceActionInsert,
  type ResourceActionSelect,
  type ConditionInsert,
  type ConditionSelect,
  type TenantSettingsType,
  type TenantInsert,
  type TenantSelect,
  type RoleInsert,
  type RoleSelect,
  type AppliedConditionType,
  type RolePermissionInsert,
  type RolePermissionSelect,
  type SubjectRoleScopeType,
  type SubjectRoleInsert,
  type SubjectRoleSelect,
  type SubjectConditionType,
  type SubjectPermissionInsert,
  type SubjectPermissionSelect,
  type AuditLogInsert,
  type AuditLogSelect,
  type SuperAdminTransferInsert,
  type SuperAdminTransferSelect,

  // Relations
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

  // Grouped exports
  flexAuthTables,
  flexAuthRelations,
} from './schema';

/**
 * Re-export schema as a namespace for convenience
 */
export * as schema from './schema';
