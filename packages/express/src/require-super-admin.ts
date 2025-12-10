/**
 * Require Super Admin Guard Middleware
 * Middleware to protect routes that require super admin privileges
 */

import type { Request, Response, NextFunction } from "express";

/**
 * FlexAuth interface for type safety
 * Using a minimal interface to avoid direct dependency resolution issues
 */
interface FlexAuthLike {
  isSuperAdmin: (subject: { id: string; type: string }) => Promise<boolean>;
}

/**
 * Options for the requireSuperAdmin middleware
 */
export interface RequireSuperAdminOptions {
  /**
   * Custom handler for forbidden responses
   * Default: returns 403 JSON response
   */
  onForbidden?: (req: Request, res: Response, reason: string) => void;
}

/**
 * Default forbidden handler for super admin
 */
function defaultForbiddenHandler(
  _req: Request,
  res: Response,
  reason: string,
): void {
  res.status(403).json({
    error: "Forbidden",
    message: reason || "Super admin access required",
    code: "SUPER_ADMIN_REQUIRED",
  });
}

/**
 * Create a super admin guard middleware
 * Only allows access if the current user is a super admin
 *
 * @param flexAuth - FlexAuth instance
 * @param options - Additional options for the middleware
 *
 * @example
 * ```typescript
 * import { requireSuperAdmin } from '@flexauth/express';
 *
 * // Protect admin routes
 * app.use('/admin', requireSuperAdmin(flexAuth));
 *
 * // Or on specific routes
 * app.get('/admin/users', requireSuperAdmin(flexAuth), async (req, res) => {
 *   // Only super admins can access this route
 *   const users = await getAllUsers();
 *   res.json(users);
 * });
 *
 * // With custom forbidden handler
 * app.post('/admin/settings', requireSuperAdmin(flexAuth, {
 *   onForbidden: (req, res, reason) => {
 *     res.redirect('/unauthorized');
 *   }
 * }), async (req, res) => {
 *   // Only super admins can modify settings
 * });
 * ```
 */
export function requireSuperAdmin(
  flexAuth: FlexAuthLike,
  options?: RequireSuperAdminOptions,
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const { onForbidden = defaultForbiddenHandler } = options || {};

  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      // Check if FlexAuth middleware is initialized
      if (!req.flexAuth) {
        res.status(500).json({
          error: "Internal Server Error",
          message: "FlexAuth middleware not initialized",
          code: "FLEXAUTH_NOT_INITIALIZED",
        });
        return;
      }

      // Check if subject is present
      if (!req.flexAuth.subject || !req.flexAuth.subject.id) {
        onForbidden(req, res, "Authentication required");
        return;
      }

      // Check if user is super admin
      const isSuperAdmin = await flexAuth.isSuperAdmin({
        id: req.flexAuth.subject.id,
        type: req.flexAuth.subject.type as "user" | "service" | "api_key",
      });

      if (!isSuperAdmin) {
        onForbidden(req, res, "Super admin access required");
        return;
      }

      // Super admin access granted, continue
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Create a super admin or permission guard middleware
 * Allows access if user is super admin OR has the specified permission
 *
 * @param flexAuth - FlexAuth instance
 * @param action - The action to check as fallback
 * @param resource - The resource to check as fallback
 * @param options - Additional options for the middleware
 *
 * @example
 * ```typescript
 * // Allow super admins OR users with 'manage' permission on 'users'
 * app.get('/users', requireSuperAdminOrPermission(flexAuth, 'manage', 'users'),
 *   async (req, res) => {
 *     // Either super admin or has manage:users permission
 *   }
 * );
 * ```
 */
export function requireSuperAdminOrPermission(
  flexAuth: FlexAuthLike,
  action: string,
  resource: string,
  options?: RequireSuperAdminOptions & {
    getContext?: (req: Request) => Record<string, unknown>;
  },
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const { onForbidden = defaultForbiddenHandler, getContext } = options || {};

  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      // Check if FlexAuth middleware is initialized
      if (!req.flexAuth) {
        res.status(500).json({
          error: "Internal Server Error",
          message: "FlexAuth middleware not initialized",
          code: "FLEXAUTH_NOT_INITIALIZED",
        });
        return;
      }

      // Check if subject is present
      if (!req.flexAuth.subject || !req.flexAuth.subject.id) {
        onForbidden(req, res, "Authentication required");
        return;
      }

      // First check if user is super admin
      const isSuperAdmin = await flexAuth.isSuperAdmin({
        id: req.flexAuth.subject.id,
        type: req.flexAuth.subject.type as "user" | "service" | "api_key",
      });

      if (isSuperAdmin) {
        // Super admin access granted
        next();
        return;
      }

      // Not super admin, check for specific permission
      const context: Record<string, unknown> = {
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      };

      if (getContext) {
        const customContext = getContext(req);
        Object.assign(context, customContext);
      }

      const hasPermission = await req.flexAuth.can(action, resource, context);

      if (hasPermission) {
        // Permission granted
        next();
        return;
      }

      // Neither super admin nor has permission
      onForbidden(
        req,
        res,
        `Super admin access or ${action}:${resource} permission required`,
      );
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Create a super admin check helper
 * Returns a function that checks if the current request is from a super admin
 *
 * @param flexAuth - FlexAuth instance
 *
 * @example
 * ```typescript
 * const checkSuperAdmin = createSuperAdminChecker(flexAuth);
 *
 * app.get('/data', async (req, res) => {
 *   const isSuperAdmin = await checkSuperAdmin(req);
 *
 *   if (isSuperAdmin) {
 *     // Return all data for super admins
 *     return res.json(await getAllData());
 *   }
 *
 *   // Return filtered data for regular users
 *   return res.json(await getFilteredData(req.flexAuth.subject.id));
 * });
 * ```
 */
export function createSuperAdminChecker(
  flexAuth: FlexAuthLike,
): (req: Request) => Promise<boolean> {
  return async (req: Request): Promise<boolean> => {
    if (!req.flexAuth?.subject?.id) {
      return false;
    }

    return flexAuth.isSuperAdmin({
      id: req.flexAuth.subject.id,
      type: req.flexAuth.subject.type as "user" | "service" | "api_key",
    });
  };
}
