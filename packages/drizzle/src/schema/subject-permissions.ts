/**
 * Subject Permissions Schema
 * Defines the flexauth_subject_permissions table
 * Direct permission overrides for individual subjects (user-level permissions)
 */

import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  jsonb,
  text,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";
import { resourceActions } from "./resource-actions";

/**
 * Applied condition type for subject permissions
 */
export interface SubjectConditionType {
  /** The condition key */
  conditionKey: string;

  /** Optional parameters for the condition */
  params?: Record<string, unknown>;
}

/**
 * Subject Permissions table
 * Direct permission overrides for individual subjects
 * These take precedence over role-based permissions
 */
export const subjectPermissions = pgTable(
  "flexauth_subject_permissions",
  {
    /** Primary key */
    id: uuid("id").defaultRandom().primaryKey(),

    /** Subject type (e.g., 'user', 'service', 'api_key') */
    subjectType: varchar("subject_type", { length: 50 })
      .default("user")
      .notNull(),

    /** Subject ID (your user ID from your user table) */
    subjectId: varchar("subject_id", { length: 255 }).notNull(),

    /** Reference to the tenant */
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),

    /** Reference to the resource-action mapping */
    resourceActionId: uuid("resource_action_id")
      .notNull()
      .references(() => resourceActions.id, { onDelete: "cascade" }),

    /** Whether the permission is allowed (overrides role permissions) */
    isAllowed: boolean("is_allowed").notNull(),

    /** Conditions that must be met for this permission */
    conditions: jsonb("conditions")
      .$type<SubjectConditionType[]>()
      .default([])
      .notNull(),

    /** Who granted this permission */
    grantedBy: varchar("granted_by", { length: 255 }),

    /** Reason for granting/denying this permission */
    reason: text("reason"),

    /** Timestamp when the permission was created */
    createdAt: timestamp("created_at").defaultNow().notNull(),

    /** Timestamp when the permission was last updated */
    updatedAt: timestamp("updated_at").defaultNow().notNull(),

    /** When this permission expires (optional) */
    expiresAt: timestamp("expires_at"),
  },
  (table) => ({
    /** Unique constraint on subject-tenant-resource-action combination */
    uniqueSubjectPermission: uniqueIndex("unique_subject_permission").on(
      table.subjectType,
      table.subjectId,
      table.tenantId,
      table.resourceActionId,
    ),

    /** Index for querying by subject */
    indexSubjectPerms: index("idx_subject_permissions_subject").on(
      table.subjectType,
      table.subjectId,
    ),

    /** Index for querying by tenant */
    indexTenantPerms: index("idx_subject_permissions_tenant").on(
      table.tenantId,
    ),
  }),
);

/**
 * Type inference for SubjectPermission insert
 */
export type SubjectPermissionInsert = typeof subjectPermissions.$inferInsert;

/**
 * Type inference for SubjectPermission select
 */
export type SubjectPermissionSelect = typeof subjectPermissions.$inferSelect;
