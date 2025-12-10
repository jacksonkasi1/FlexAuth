/**
 * Subject Roles Schema
 * Defines the flexauth_subject_roles table
 * Maps subjects (users, services, API keys) to roles within tenants
 */

import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { roles } from './roles';
import { tenants } from './tenants';

/**
 * Subject role scope type
 * Defines optional scoping for role assignments (e.g., department-level access)
 */
export interface SubjectRoleScopeType {
  /** Department-level scope */
  departmentId?: string;

  /** Any additional scope attributes */
  [key: string]: unknown;
}

/**
 * Subject Roles table
 * Maps subjects to roles within tenants
 */
export const subjectRoles = pgTable(
  'flexauth_subject_roles',
  {
    /** Primary key */
    id: uuid('id').defaultRandom().primaryKey(),

    /** Subject type (e.g., 'user', 'service', 'api_key') */
    subjectType: varchar('subject_type', { length: 50 })
      .default('user')
      .notNull(),

    /** Subject ID (your user ID from your user table) */
    subjectId: varchar('subject_id', { length: 255 }).notNull(),

    /** Reference to the role */
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),

    /** Reference to the tenant */
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),

    /** Whether this subject is a super admin for the tenant */
    isSuperAdmin: boolean('is_super_admin').default(false).notNull(),

    /** Optional scope for department-level or other scoped access */
    scope: jsonb('scope').$type<SubjectRoleScopeType>(),

    /** Who assigned this role */
    assignedBy: varchar('assigned_by', { length: 255 }),

    /** Timestamp when the role was assigned */
    assignedAt: timestamp('assigned_at').defaultNow().notNull(),

    /** When this role assignment expires (optional) */
    expiresAt: timestamp('expires_at'),

    /** Whether the role assignment is currently active */
    isActive: boolean('is_active').default(true).notNull(),
  },
  (table) => ({
    /** Unique constraint on subject-role-tenant combination */
    uniqueSubjectRole: uniqueIndex('unique_subject_role').on(
      table.subjectType,
      table.subjectId,
      table.roleId,
      table.tenantId
    ),

    /** Index for querying by subject */
    indexSubject: index('idx_subject').on(
      table.subjectType,
      table.subjectId
    ),

    /** Index for querying by tenant */
    indexTenant: index('idx_subject_roles_tenant').on(table.tenantId),

    /** Index for querying by role */
    indexRole: index('idx_subject_roles_role').on(table.roleId),
  })
);

/**
 * Type inference for SubjectRole insert
 */
export type SubjectRoleInsert = typeof subjectRoles.$inferInsert;

/**
 * Type inference for SubjectRole select
 */
export type SubjectRoleSelect = typeof subjectRoles.$inferSelect;
