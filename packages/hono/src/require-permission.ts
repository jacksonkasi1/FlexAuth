/**
 * FlexAuth Require Permission Guard
 * Middleware to protect routes based on permissions
 */

import type { Context, MiddlewareHandler } from "hono";

/**
 * Options for requirePermission middleware
 */
export interface RequirePermissionOptions {
  /**
   * Custom handler for forbidden requests (permission denied)
   * Return Response to stop execution
   */
  onForbidden?: (c: Context) => Promise<Response | void> | Response | void;
}

/**
 * Default forbidden handler
 */
const defaultForbiddenHandler = async (c: Context) => {
  return c.json(
    {
      error: "Forbidden",
      message: "Permission denied",
      code: "PERMISSION_DENIED",
    },
    403,
  );
};

/**
 * Create a permission guard middleware
 * Ensures the subject has the required permission before proceeding
 *
 * @param action - Action to check (e.g., 'read', 'create')
 * @param resource - Resource to check (e.g., 'case', 'document')
 * @param options - Optional configuration
 *
 * @example
 * ```typescript
 * app.post(
 *   '/cases',
 *   requirePermission('create', 'case'),
 *   async (c) => {
 *     // Only reached if subject has permission
 *     return c.json({ success: true });
 *   }
 * );
 * ```
 */
export function requirePermission(
  action: string,
  resource: string,
  options?: RequirePermissionOptions,
): MiddlewareHandler {
  const { onForbidden = defaultForbiddenHandler } = options || {};

  return async (c, next) => {
    // Get FlexAuth context attached by main middleware
    const flexAuth = c.get("flexAuth");

    if (!flexAuth) {
      throw new Error(
        "FlexAuth middleware not found. Make sure to apply flexAuthMiddleware before using requirePermission.",
      );
    }

    // Check permission
    const allowed = await flexAuth.can(action, resource);

    if (!allowed) {
      const response = await onForbidden(c);
      if (response) return response;
      // If handler didn't return response, stop execution chain
      return;
    }

    await next();
    return;
  };
}
