/**
 * Resource-Actions Schema
 * Defines the flexauth_resource_actions table
 * Maps which actions are valid for which resources
 */

import {
  pgTable,
  uuid,
  boolean,
  timestamp,
  jsonb,
  varchar,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { resources } from "./resources";
import { actions } from "./actions";

/**
 * Resource-Actions mapping table
 * Defines which actions can be performed on which resources
 */
export const resourceActions = pgTable(
  "flexauth_resource_actions",
  {
    /** Primary key */
    id: uuid("id").defaultRandom().primaryKey(),

    /** Reference to the resource */
    resourceId: uuid("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),

    /** Reference to the action */
    actionId: uuid("action_id")
      .notNull()
      .references(() => actions.id, { onDelete: "cascade" }),

    /** Conditions that can be applied to this resource-action pair */
    availableConditions: jsonb("available_conditions")
      .$type<string[]>()
      .default([])
      .notNull(),

    /** Default condition to apply (if any) */
    defaultCondition: varchar("default_condition", { length: 100 }),

    /** Whether the mapping is currently active */
    isActive: boolean("is_active").default(true).notNull(),

    /** Timestamp when the mapping was created */
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    /** Unique constraint on resource-action combination */
    uniqueResourceAction: uniqueIndex("unique_resource_action").on(
      table.resourceId,
      table.actionId,
    ),
  }),
);

/**
 * Type inference for ResourceAction insert
 */
export type ResourceActionInsert = typeof resourceActions.$inferInsert;

/**
 * Type inference for ResourceAction select
 */
export type ResourceActionSelect = typeof resourceActions.$inferSelect;
