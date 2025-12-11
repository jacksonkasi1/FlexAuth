/**
 * Role Permissions Schema
 * Defines the flexauth_role_permissions table
 * Maps permissions to roles for resource-action pairs
 */

import {
  pgTable,
  uuid,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { roles } from "./roles";
import { resourceActions } from "./resource-actions";

/**
 * Applied condition type for permissions
 */
export interface AppliedConditionType {
  /** The condition key */
  conditionKey: string;

  /** Optional parameters for the condition */
  params?: Record<string, unknown>;
}

/**
 * Role Permissions table
 * Admin-configured permissions for each role
 */
export const rolePermissions = pgTable(
  "flexauth_role_permissions",
  {
    /** Primary key */
    id: uuid("id").defaultRandom().primaryKey(),

    /** Reference to the role */
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),

    /** Reference to the resource-action mapping */
    resourceActionId: uuid("resource_action_id")
      .notNull()
      .references(() => resourceActions.id, { onDelete: "cascade" }),

    /** Whether the permission is allowed */
    isAllowed: boolean("is_allowed").default(false).notNull(),

    /** Conditions that must be met for this permission */
    conditions: jsonb("conditions")
      .$type<AppliedConditionType[]>()
      .default([])
      .notNull(),

    /** Timestamp when the permission was created */
    createdAt: timestamp("created_at").defaultNow().notNull(),

    /** Timestamp when the permission was last updated */
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    /** Unique constraint on role-resource-action combination */
    uniqueRoleResourceAction: uniqueIndex("unique_role_resource_action").on(
      table.roleId,
      table.resourceActionId,
    ),
  }),
);

/**
 * Type inference for RolePermission insert
 */
export type RolePermissionInsert = typeof rolePermissions.$inferInsert;

/**
 * Type inference for RolePermission select
 */
export type RolePermissionSelect = typeof rolePermissions.$inferSelect;
