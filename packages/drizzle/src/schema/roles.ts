/**
 * Roles Schema
 * Defines the flexauth_roles table
 * Roles are named sets of permissions that can be assigned to subjects
 */

import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * Roles table
 * Admin-created roles per tenant
 */
export const roles = pgTable(
  "flexauth_roles",
  {
    /** Primary key */
    id: uuid("id").defaultRandom().primaryKey(),

    /** Reference to the tenant this role belongs to */
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),

    /** Unique role key within the tenant (e.g., 'admin', 'doctor', 'nurse') */
    key: varchar("key", { length: 100 }).notNull(),

    /** Human-readable display name */
    displayName: varchar("display_name", { length: 255 }).notNull(),

    /** Optional description */
    description: text("description"),

    /** Parent role ID for inheritance (optional) */
    parentRoleId: uuid("parent_role_id"),

    /** Whether this is a system role (cannot be deleted) */
    isSystem: boolean("is_system").default(false).notNull(),

    /** Whether the role is currently active */
    isActive: boolean("is_active").default(true).notNull(),

    /** Timestamp when the role was created */
    createdAt: timestamp("created_at").defaultNow().notNull(),

    /** Timestamp when the role was last updated */
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    /** Unique constraint on tenant-role key combination */
    uniqueTenantRole: uniqueIndex("unique_tenant_role").on(
      table.tenantId,
      table.key,
    ),
  }),
);

/**
 * Type inference for Role insert
 */
export type RoleInsert = typeof roles.$inferInsert;

/**
 * Type inference for Role select
 */
export type RoleSelect = typeof roles.$inferSelect;
