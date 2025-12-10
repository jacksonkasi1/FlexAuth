/**
 * FlexAuth Express Middleware
 * Main middleware for attaching FlexAuth to Express requests
 */

import type { Request, Response, NextFunction } from "express";

/**
 * FlexAuth interface for type safety
 * Using a minimal interface to avoid direct dependency resolution issues
 */
interface FlexAuthLike {
  can: (
    subject: { id: string; type: string },
    action: string,
    resource: string,
    context?: Record<string, unknown>,
  ) => Promise<boolean>;
}

/**
 * FlexAuth request extension
 * Attached to Express Request by the middleware
 */
export interface FlexAuthRequest {
  /** Subject information */
  subject: {
    id: string;
    type: string;
  };

  /** Tenant ID */
  tenantId: string;

  /**
   * Check if subject can perform action on resource
   * Convenience method attached to the request
   */
  can: (
    action: string,
    resource: string,
    context?: Record<string, unknown>,
  ) => Promise<boolean>;
}

/**
 * Extend Express Request interface
 */
declare global {
  namespace Express {
    interface Request {
      flexAuth: FlexAuthRequest;
    }
  }
}

/**
 * Options for FlexAuth middleware
 */
export interface FlexAuthMiddlewareOptions {
  /** FlexAuth instance */
  flexAuth: FlexAuthLike;

  /**
   * Function to extract subject from request
   * Return null if no authenticated user
   */
  getSubject: (req: Request) => { id: string; type?: string } | null;

  /**
   * Function to extract tenant ID from request
   * Return null if no tenant context
   */
  getTenantId: (req: Request) => string | null;

  /**
   * Custom handler for unauthorized requests (no authenticated user)
   * Default: returns 401 JSON response
   */
  onUnauthorized?: (req: Request, res: Response, reason: string) => void;

  /**
   * Custom handler for forbidden requests (permission denied)
   * Default: returns 403 JSON response
   */
  onForbidden?: (req: Request, res: Response, reason: string) => void;

  /**
   * Whether to require authentication (subject must be present)
   * Default: true
   */
  requireAuth?: boolean;
}

/**
 * Default unauthorized handler
 */
function defaultUnauthorizedHandler(
  _req: Request,
  res: Response,
  reason: string,
): void {
  res.status(401).json({
    error: "Unauthorized",
    message: reason || "Authentication required",
    code: "UNAUTHORIZED",
  });
}

/**
 * Create FlexAuth middleware
 * Attaches permission checking helpers to the request object
 *
 * @example
 * ```typescript
 * import { flexAuthMiddleware } from '@flexauth/express';
 *
 * app.use(flexAuthMiddleware({
 *   flexAuth,
 *   getSubject: (req) => req.user ? { id: req.user.id, type: 'user' } : null,
 *   getTenantId: (req) => req.user?.tenantId || null,
 * }));
 *
 * // Then in your routes:
 * app.get('/cases', async (req, res) => {
 *   const canRead = await req.flexAuth.can('read', 'case');
 *   // ...
 * });
 * ```
 */
export function flexAuthMiddleware(
  options: FlexAuthMiddlewareOptions,
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const {
    flexAuth,
    getSubject,
    getTenantId,
    onUnauthorized = defaultUnauthorizedHandler,
    requireAuth = true,
  } = options;
  // Note: onForbidden is available in options but not used in this middleware
  // It's used by the requirePermission middleware instead

  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const subject = getSubject(req);
      const tenantId = getTenantId(req);

      // Check if authentication is required
      if (!subject && requireAuth) {
        onUnauthorized(req, res, "No authenticated user");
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

        return flexAuth.can(
          { id: subject.id, type: subject.type || "user" },
          action,
          resource,
          {
            tenantId: tenantId || undefined,
            ...context,
          },
        );
      };

      // Attach FlexAuth helpers to request
      req.flexAuth = {
        subject: subject
          ? { id: subject.id, type: subject.type || "user" }
          : { id: "", type: "user" },
        tenantId: tenantId || "",
        can,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Create FlexAuth middleware (alias for flexAuthMiddleware)
 */
export const createFlexAuthMiddleware = flexAuthMiddleware;
