# FlexAuth Maintainer's Guide

This guide is designed to help maintainers understand the architecture, internal logic, and design decisions behind FlexAuth. It explains the "Why" and "How" of the codebase.

## 1. System Architecture

FlexAuth is a monorepo managed by **Bun**. It is split into decoupled packages to allow separate consumption of the core logic, database schema, and framework integrations.

### Package Overview

| Package | Purpose | Dependencies |
|---------|---------|--------------|
| **`@flexauth/core`** | The "Brain". Contains the permission engine, cache logic, admin services, and type definitions. | `ioredis` (optional), Peer: `drizzle-orm` |
| **`@flexauth/drizzle`** | The "Data Layer". Defines the SQL schema, relations, and types. | `drizzle-orm` |
| **`@flexauth/express`** | Middleware integration for Express.js. | `@flexauth/core` |
| **`@flexauth/hono`** | Middleware integration for Hono.js. | `@flexauth/core` |
| **`@flexauth/react`** | Frontend context, hooks, and components. | `@flexauth/core` (types only) |

### Design Principles

1.  **Code-First Definitions**: Resources and Actions are defined in code (developers control validation), while Roles and Rules are defined in the DB (admins control policy).
2.  **Fail-Safe**: Default deny policy. If any part of the chain fails or is ambiguous, access is denied.
3.  **Tenant-First**: Almost all operations require `tenantId`. FlexAuth is multi-tenant by default.

---

## 2. The Permission Engine

The core logic resides in `packages/core/src/engine`. The entry point is `check-permission.ts`.

### Resolution Flow

When `can(subject, action, resource)` is called, the engine follows this strict order of operations:

1.  **Super Admin Check**:
    *   Checks if the subject has `isSuperAdmin: true` in `subject_roles` table.
    *   If true, returns `ALLOWED` immediately.
    *   *Cache Key*: `flexauth:superadmin:{type}:{id}`

2.  **Resource-Action Lookup**:
    *   Converts string keys (e.g., `"read"`, `"document"`) into the internal `resource_action_id` (UUID).
    *   If the combination doesn't exist, returns `DENIED` (Invalid action).

3.  **Subject Permission (Direct Override)**:
    *   Checks `subject_permissions` table for a direct rule.
    *   **Logic**: Direct rules override roles. Useful for temporary access or bans.
    *   *Condition Check*: If present, conditions are evaluated.
    *   If found, returns the result (`ALLOWED` or `DENIED`).

4.  **Role Permissions**:
    *   Fetches all valid roles for the subject in the given tenant.
    *   Iterates through roles to find a matching `role_permission`.
    *   **Logic**: If *any* role grants permission AND its conditions pass, access is `ALLOWED`.
    *   *Note*: A role cannot explicitly "deny" in a way that overrides another role's "allow". Access is additive.

5.  **Role Inheritance**:
    *   If direct roles don't grant access, it checks `parent_role_id` recursively.

6.  **Default Deny**:
    *   If no rule explicitly allows access, return `DENIED`.

---

## 3. Caching Strategy

Performance is critical. We use a sophisticated caching strategy implemented in `packages/core/src/adapters` and `packages/core/src/engine/cache-keys.ts`.

### Key Structure

We use namespaced keys to avoid collisions:

*   **Permission Result**: `flexauth:{subjectType}:{subjectId}:{resource}:{action}[:{contextHash}]`
    *   Stores the final boolean result.
    *   Includes `contextHash` if conditions were evaluated against context.
*   **Subject Roles**: `flexauth:{subjectType}:{subjectId}:tenant:{tenantId}:roles`
*   **Super Admin**: `flexauth:superadmin:{subjectType}:{subjectId}`

### Invalidation Strategy

Invalidation is handled by the Admin Services (`src/admin/`). We do **not** use TTL-only caching; we actively invalidate on writes.

*   **Role Update**: Invalidates `flexauth:role:{id}:*` patterns.
*   **Subject Update**: Invalidates `flexauth:{subjectType}:{subjectId}:*` patterns.
*   **Tenant Update**: Invalidates `flexauth:tenant:{id}:*` patterns.

> **Maintainer Note**: The `RedisAdapter` implements `SCAN` for invalidation instead of `KEYS`. This is crucial for production performance to prevent blocking the Redis main thread.

---

## 4. Admin Services

The `src/admin/` directory acts as the mutation layer. It separates the "Checking" (Engine) from the "Management" (Admin).

*   **RoleService**: CRUD for roles. Handles inheritance logic.
*   **PermissionService**: Manages the `role_permissions` and `subject_permissions` tables.
*   **SubjectService**: Handles role assignments (`assignRole`) and super admin transfers.

**Workflow for Mutations:**
1.  Perform DB operation via Drizzle.
2.  Log operation (if audit enabled).
3.  **Call Invalidate**: Explicitly invalidate relevant cache keys.

---

## 5. Conditions System

Conditions (`src/conditions/`) allow dynamic, context-aware rules.

*   **Structure**: A condition consists of a `handler` (function) and a definition (metadata).
*   **Storage**: Condition *definitions* are in code. Condition *assignments* are in the DB (stored as a JSON array `[{ "conditionKey": "own_record" }]` on the permission row).
*   **Evaluation**:
    *   The engine sees a permission row has `conditions` JSON.
    *   It passes the `context` object to the `ConditionEvaluator`.
    *   The evaluator runs the mapped handler function.

---

## 6. How to Contribute / Extend

### Adding a New Built-in Condition

1.  Create a file in `packages/core/src/conditions/`.
2.  Implement the handler: `(context: ConditionContext) => Promise<boolean>`.
3.  Export the `ConditionDefinition`.
4.  Export it in `packages/core/src/conditions/index.ts`.

### Adding a New Database Adapter

Currently, FlexAuth is optimized for Drizzle. To support Prisma or TypeORM:

1.  Look at `packages/core/src/types/config.ts` -> `DatabaseAdapter`.
2.  This interface is currently implicit based on Drizzle's query builder syntax (`db.query.table.findMany`).
3.  To support others, we would need to formalize this interface into a generic CRUD adapter pattern (e.g., `findMany`, `create`, `update`) and write a wrapper class.

### Running Tests

We use `bun test`.

```bash
# Run all tests
bun test

# Run tests for specific package
cd packages/core
bun test
```

### Type Checking

Since this is a monorepo with references, use the build flag or the project-specific check:

```bash
# From root (checks all)
bun x tsc -b

# From inside a package
cd packages/core
bun run typecheck
```
