/**
 * Schema Relations
 * Defines all relationships between FlexAuth tables using Drizzle ORM relations
 */

import { relations } from "drizzle-orm";
import { resources } from "./resources";
import { actions } from "./actions";
import { resourceActions } from "./resource-actions";
import { conditions } from "./conditions";
import { tenants } from "./tenants";
import { roles } from "./roles";
import { rolePermissions } from "./role-permissions";
import { subjectRoles } from "./subject-roles";
import { subjectPermissions } from "./subject-permissions";
import { auditLogs } from "./audit-logs";
import { superAdminTransfers } from "./super-admin-transfers";

// ============================================
// RESOURCES RELATIONS
// ============================================

/**
 * Resources have many resource-action mappings
 */
export const resourcesRelations = relations(resources, ({ many }) => ({
  /** Resource-action mappings for this resource */
  resourceActions: many(resourceActions),
}));

// ============================================
// ACTIONS RELATIONS
// ============================================

/**
 * Actions have many resource-action mappings
 */
export const actionsRelations = relations(actions, ({ many }) => ({
  /** Resource-action mappings for this action */
  resourceActions: many(resourceActions),
}));

// ============================================
// RESOURCE-ACTIONS RELATIONS
// ============================================

/**
 * Resource-actions belong to a resource and action, and have many permissions
 */
export const resourceActionsRelations = relations(
  resourceActions,
  ({ one, many }) => ({
    /** The resource this mapping belongs to */
    resource: one(resources, {
      fields: [resourceActions.resourceId],
      references: [resources.id],
    }),

    /** The action this mapping belongs to */
    action: one(actions, {
      fields: [resourceActions.actionId],
      references: [actions.id],
    }),

    /** Role permissions using this resource-action */
    rolePermissions: many(rolePermissions),

    /** Subject permissions using this resource-action */
    subjectPermissions: many(subjectPermissions),
  }),
);

// ============================================
// CONDITIONS RELATIONS
// ============================================

/**
 * Conditions are standalone entities (referenced by key in JSONB)
 * No direct foreign key relations needed
 */
export const conditionsRelations = relations(conditions, () => ({}));

// ============================================
// TENANTS RELATIONS
// ============================================

/**
 * Tenants have many roles, subject roles, subject permissions, and audit logs
 */
export const tenantsRelations = relations(tenants, ({ many }) => ({
  /** Roles belonging to this tenant */
  roles: many(roles),

  /** Subject-role assignments in this tenant */
  subjectRoles: many(subjectRoles),

  /** Direct subject permissions in this tenant */
  subjectPermissions: many(subjectPermissions),

  /** Audit logs for this tenant */
  auditLogs: many(auditLogs),

  /** Super admin transfers in this tenant */
  superAdminTransfers: many(superAdminTransfers),
}));

// ============================================
// ROLES RELATIONS
// ============================================

/**
 * Roles belong to a tenant, may have a parent role, and have many permissions and subjects
 */
export const rolesRelations = relations(roles, ({ one, many }) => ({
  /** The tenant this role belongs to */
  tenant: one(tenants, {
    fields: [roles.tenantId],
    references: [tenants.id],
  }),

  /** Parent role for inheritance (optional) */
  parentRole: one(roles, {
    fields: [roles.parentRoleId],
    references: [roles.id],
    relationName: "roleHierarchy",
  }),

  /** Child roles that inherit from this role */
  childRoles: many(roles, {
    relationName: "roleHierarchy",
  }),

  /** Permissions assigned to this role */
  permissions: many(rolePermissions),

  /** Subjects assigned to this role */
  subjects: many(subjectRoles),
}));

// ============================================
// ROLE PERMISSIONS RELATIONS
// ============================================

/**
 * Role permissions belong to a role and a resource-action mapping
 */
export const rolePermissionsRelations = relations(
  rolePermissions,
  ({ one }) => ({
    /** The role this permission belongs to */
    role: one(roles, {
      fields: [rolePermissions.roleId],
      references: [roles.id],
    }),

    /** The resource-action this permission applies to */
    resourceAction: one(resourceActions, {
      fields: [rolePermissions.resourceActionId],
      references: [resourceActions.id],
    }),
  }),
);

// ============================================
// SUBJECT ROLES RELATIONS
// ============================================

/**
 * Subject roles belong to a role and tenant
 */
export const subjectRolesRelations = relations(subjectRoles, ({ one }) => ({
  /** The role assigned to the subject */
  role: one(roles, {
    fields: [subjectRoles.roleId],
    references: [roles.id],
  }),

  /** The tenant this assignment is in */
  tenant: one(tenants, {
    fields: [subjectRoles.tenantId],
    references: [tenants.id],
  }),
}));

// ============================================
// SUBJECT PERMISSIONS RELATIONS
// ============================================

/**
 * Subject permissions belong to a tenant and resource-action mapping
 */
export const subjectPermissionsRelations = relations(
  subjectPermissions,
  ({ one }) => ({
    /** The tenant this permission is in */
    tenant: one(tenants, {
      fields: [subjectPermissions.tenantId],
      references: [tenants.id],
    }),

    /** The resource-action this permission applies to */
    resourceAction: one(resourceActions, {
      fields: [subjectPermissions.resourceActionId],
      references: [resourceActions.id],
    }),
  }),
);

// ============================================
// AUDIT LOGS RELATIONS
// ============================================

/**
 * Audit logs optionally belong to a tenant
 */
export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  /** The tenant this log belongs to (optional) */
  tenant: one(tenants, {
    fields: [auditLogs.tenantId],
    references: [tenants.id],
  }),
}));

// ============================================
// SUPER ADMIN TRANSFERS RELATIONS
// ============================================

/**
 * Super admin transfers belong to a tenant
 */
export const superAdminTransfersRelations = relations(
  superAdminTransfers,
  ({ one }) => ({
    /** The tenant this transfer occurred in */
    tenant: one(tenants, {
      fields: [superAdminTransfers.tenantId],
      references: [tenants.id],
    }),
  }),
);
