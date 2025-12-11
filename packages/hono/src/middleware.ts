/**
 * FlexAuth Hono Middleware
 * Main middleware for attaching FlexAuth to Hono requests
 */

import type { Context, MiddlewareHandler } from "hono";
import type { FlexAuth } from "@flexauth/core";

/**
 * FlexAuth context extension
 * Attached to Hono Context variables by the middleware
 */
export interface FlexAuthContext {
  /** Subject information */
  subject: {
    id: string;
    type: string;
  };

  /** Tenant ID */
  tenantId: string;

  /**
   * Check if subject can perform action on resource
   * Convenience method attached to the context
   */
  can: (
    action: string,
    resource: string,
    context?: Record<string, unknown>,
  ) => Promise<boolean>;
}

/**
 * Extend Hono Variables map
 * This allows strict typing for c.get('flexAuth') and c.var.flexAuth
 */
declare module "hono" {
  interface ContextVariableMap {
    flexAuth: FlexAuthContext;
  }
}

/**
 * Options for FlexAuth middleware
 */
export interface FlexAuthMiddlewareOptions {
  /** FlexAuth instance */
  flexAuth: FlexAuth;

  /**
   * Function to extract subject from context
   * Return null if no authenticated user
   */
  getSubject: (c: Context) => { id: string; type?: string } | null;

  /**
   * Function to extract tenant ID from context
   * Return null if no tenant context
   */
  getTenantId: (c: Context) => string | null;

  /**
   * Custom handler for unauthorized requests (no authenticated user)
   * Return Response to stop execution, or void to continue (usually stops)
   * Default: returns 401 JSON response
   */
  onUnauthorized?: (
    c: Context,
    reason: string,
  ) => Promise<Response | void> | Response | void;

  /**
   * Whether to require authentication (subject must be present)
   * Default: true
   */
  requireAuth?: boolean;
}

/**
 * Default unauthorized handler
 */
const defaultUnauthorizedHandler = async (c: Context, reason: string) => {
  return c.json(
    {
      error: "Unauthorized",
      message: reason || "Authentication required",
      code: "UNAUTHORIZED",
    },
    401,
  );
};

/**
 * Create FlexAuth middleware
 * Attaches permission checking helpers to the request context (c.var.flexAuth)
 *
 * @example
 * ```typescript
 * import { Hono } from 'hono';
 * import { flexAuthMiddleware } from '@flexauth/hono';
 *
 * const app = new Hono();
 *
 * app.use('*', flexAuthMiddleware({
 *   flexAuth,
 *   getSubject: (c) => c.get('user') ? { id: c.get('user').id, type: 'user' } : null,
 *   getTenantId: (c) => c.req.header('x-tenant-id') || null,
 * }));
 *
 * // Then in your routes:
 * app.get('/cases', async (c) => {
 *   const canRead = await c.var.flexAuth.can('read', 'case');
 *   if (!canRead) return c.json({ error: 'Forbidden' }, 403);
 *   // ...
 * });
 * ```
 */
export function flexAuthMiddleware(
  options: FlexAuthMiddlewareOptions,
): MiddlewareHandler {
  const {
    flexAuth,
    getSubject,
    getTenantId,
    onUnauthorized = defaultUnauthorizedHandler,
    requireAuth = true,
  } = options;

  return async (c, next) => {
    const subject = getSubject(c);
    const tenantId = getTenantId(c);

    // Check if authentication is required
    if (!subject && requireAuth) {
      const response = await onUnauthorized(c, "No authenticated user");
      if (response) return response;
      // If onUnauthorized didn't return a response, we stop execution anyway for safety
      // unless it explicitly handled it (e.g. throwing error)
      return;
    }

    // Build the can function
    const can = async (
      action: string,
      resource: string,
      context?: Record<string, unknown>,
    ): Promise<boolean> => {
      if (!subject) {
        return false;
      }

      // We explicitly cast the subject object to any to ensure runtime compatibility
      // with FlexAuth core which expects specific SubjectType unions but handles strings/objects at runtime
      return flexAuth.can(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        { id: subject.id, type: subject.type || "user" } as any,
        action,
        resource,
        {
          tenantId: tenantId || undefined,
          ...context,
        },
      );
    };

    // Attach FlexAuth helpers to context variables
    c.set("flexAuth", {
      subject: subject
        ? { id: subject.id, type: subject.type || "user" }
        : { id: "", type: "user" },
      tenantId: tenantId || "",
      can,
    });

    await next();
    return;
  };
}

/**
 * Alias for flexAuthMiddleware
 */
export const createFlexAuthMiddleware = flexAuthMiddleware;
