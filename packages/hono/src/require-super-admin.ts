/**
 * FlexAuth Require Super Admin Guard
 * Middleware to protect routes that require super admin privileges
 */

import type { Context, MiddlewareHandler } from "hono";

/**
 * FlexAuth interface for type safety
 * Using a minimal interface to avoid direct dependency resolution issues
 */
interface FlexAuthLike {
  isSuperAdmin: (subject: { id: string; type: string }) => Promise<boolean>;
  can: (
    subject: { id: string; type: string },
    action: string,
    resource: string,
    context?: Record<string, unknown>,
  ) => Promise<boolean>;
}

/**
 * Options for requireSuperAdmin middleware
 */
export interface RequireSuperAdminOptions {
  /**
   * Custom handler for forbidden requests
   * Return Response to stop execution
   */
  onForbidden?: (
    c: Context,
    reason: string,
  ) => Promise<Response | void> | Response | void;
}

/**
 * Default forbidden handler
 */
const defaultForbiddenHandler = async (c: Context, reason: string) => {
  return c.json(
    {
      error: "Forbidden",
      message: reason || "Super admin access required",
      code: "SUPER_ADMIN_REQUIRED",
    },
    403,
  );
};

/**
 * Create a super admin guard middleware
 * Only allows access if the current user is a super admin
 *
 * @param flexAuth - FlexAuth instance
 * @param options - Additional options
 *
 * @example
 * ```typescript
 * app.get(
 *   '/admin/stats',
 *   requireSuperAdmin(flexAuth),
 *   async (c) => {
 *     return c.json({ stats: '...' });
 *   }
 * );
 * ```
 */
export function requireSuperAdmin(
  flexAuth: FlexAuthLike,
  options?: RequireSuperAdminOptions,
): MiddlewareHandler {
  const { onForbidden = defaultForbiddenHandler } = options || {};

  return async (c, next) => {
    // Get FlexAuth context attached by main middleware
    const flexAuthContext = c.get("flexAuth");

    if (!flexAuthContext) {
      return c.json(
        {
          error: "Internal Server Error",
          message: "FlexAuth middleware not initialized",
          code: "FLEXAUTH_NOT_INITIALIZED",
        },
        500,
      );
    }

    const { subject } = flexAuthContext;

    if (!subject || !subject.id) {
      const response = await onForbidden(c, "Authentication required");
      if (response) return response;
      return;
    }

    // Check super admin status
    const isSuperAdmin = await flexAuth.isSuperAdmin({
      id: subject.id,
      type: subject.type,
    });

    if (!isSuperAdmin) {
      const response = await onForbidden(c, "Super admin access required");
      if (response) return response;
      return;
    }

    await next();
    return;
  };
}

/**
 * Create a super admin or permission guard middleware
 * Allows access if user is super admin OR has the specified permission
 *
 * @param flexAuth - FlexAuth instance
 * @param action - The action to check as fallback
 * @param resource - The resource to check as fallback
 * @param options - Additional options
 */
export function requireSuperAdminOrPermission(
  flexAuth: FlexAuthLike,
  action: string,
  resource: string,
  options?: RequireSuperAdminOptions & {
    getContext?: (c: Context) => Record<string, unknown>;
  },
): MiddlewareHandler {
  const { onForbidden = defaultForbiddenHandler, getContext } = options || {};

  return async (c, next) => {
    // Get FlexAuth context
    const flexAuthContext = c.get("flexAuth");

    if (!flexAuthContext) {
      return c.json(
        {
          error: "Internal Server Error",
          message: "FlexAuth middleware not initialized",
          code: "FLEXAUTH_NOT_INITIALIZED",
        },
        500,
      );
    }

    const { subject } = flexAuthContext;

    if (!subject || !subject.id) {
      const response = await onForbidden(c, "Authentication required");
      if (response) return response;
      return;
    }

    // 1. Check super admin
    const isSuperAdmin = await flexAuth.isSuperAdmin({
      id: subject.id,
      type: subject.type,
    });

    if (isSuperAdmin) {
      await next();
      return;
    }

    // 2. Check permission
    const context: Record<string, unknown> = {};
    if (getContext) {
      const customContext = getContext(c);
      Object.assign(context, customContext);
    }

    const hasPermission = await flexAuthContext.can(action, resource, context);

    if (hasPermission) {
      await next();
      return;
    }

    // Denied
    const response = await onForbidden(
      c,
      `Super admin access or ${action}:${resource} permission required`,
    );
    if (response) return response;
    return;
  };
}
