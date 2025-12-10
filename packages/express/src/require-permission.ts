/**
 * Require Permission Guard Middleware
 * Middleware to protect routes by requiring specific permissions
 */

import type { Request, Response, NextFunction } from 'express';

/**
 * Options for the requirePermission middleware
 */
export interface RequirePermissionOptions {
  /**
   * Function to extract resource ID from request
   * Useful for checking permissions on specific resource instances
   */
  getResourceId?: (req: Request) => string | undefined;

  /**
   * Function to extract additional context from request
   * This context is passed to condition handlers
   */
  getContext?: (req: Request) => Record<string, unknown>;

  /**
   * Custom handler for forbidden responses
   * Default: returns 403 JSON response
   */
  onForbidden?: (req: Request, res: Response, reason: string) => void;
}

/**
 * Default forbidden handler
 */
function defaultForbiddenHandler(
  _req: Request,
  res: Response,
  reason: string
): void {
  res.status(403).json({
    error: 'Forbidden',
    message:
      reason ||
      "You don't have permission to perform this action. Please contact your Admin.",
    code: 'PERMISSION_DENIED',
  });
}

/**
 * Create a permission guard middleware
 * Checks if the current user has permission to perform an action on a resource
 *
 * @param action - The action to check (e.g., 'read', 'update', 'delete')
 * @param resource - The resource to check (e.g., 'document', 'case')
 * @param options - Additional options for the middleware
 *
 * @example
 * ```typescript
 * import { requirePermission } from '@flexauth/express';
 *
 * // Simple usage
 * app.get('/cases', requirePermission('read', 'case'), async (req, res) => {
 *   // User has permission to read cases
 *   const cases = await getCases();
 *   res.json(cases);
 * });
 *
 * // With resource ID from params
 * app.put('/cases/:id', requirePermission('update', 'case', {
 *   getResourceId: (req) => req.params.id
 * }), async (req, res) => {
 *   // User has permission to update this specific case
 *   const updated = await updateCase(req.params.id, req.body);
 *   res.json(updated);
 * });
 *
 * // With additional context for conditions
 * app.post('/cases/:id/share', requirePermission('share', 'case', {
 *   getResourceId: (req) => req.params.id,
 *   getContext: (req) => ({
 *     targetUserId: req.body.targetUserId,
 *     approvalChecker: async (caseId) => {
 *       const caseData = await getCase(caseId);
 *       return caseData.status === 'approved';
 *     }
 *   })
 * }), async (req, res) => {
 *   // User has permission to share this case
 *   await shareCase(req.params.id, req.body.targetUserId);
 *   res.json({ success: true });
 * });
 * ```
 */
export function requirePermission(
  action: string,
  resource: string,
  options?: RequirePermissionOptions
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const {
    getResourceId,
    getContext,
    onForbidden = defaultForbiddenHandler,
  } = options || {};

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // Check if FlexAuth middleware is initialized
      if (!req.flexAuth) {
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'FlexAuth middleware not initialized',
          code: 'FLEXAUTH_NOT_INITIALIZED',
        });
        return;
      }

      // Build context
      const context: Record<string, unknown> = {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      };

      // Add resource ID if provided
      if (getResourceId) {
        const resourceId = getResourceId(req);
        if (resourceId) {
          context.resourceId = resourceId;
        }
      }

      // Add custom context if provided
      if (getContext) {
        const customContext = getContext(req);
        Object.assign(context, customContext);
      }

      // Check permission
      const allowed = await req.flexAuth.can(action, resource, context);

      if (!allowed) {
        onForbidden(
          req,
          res,
          `Permission denied: ${action} on ${resource}`
        );
        return;
      }

      // Permission granted, continue to next middleware
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Create a permission guard that requires any of the specified permissions
 *
 * @param checks - Array of action/resource pairs to check
 * @param options - Additional options for the middleware
 *
 * @example
 * ```typescript
 * // User needs either 'read' on 'case' OR 'read' on 'document'
 * app.get('/search', requireAnyPermission([
 *   { action: 'read', resource: 'case' },
 *   { action: 'read', resource: 'document' }
 * ]), async (req, res) => {
 *   // User has at least one of the required permissions
 * });
 * ```
 */
export function requireAnyPermission(
  checks: Array<{ action: string; resource: string }>,
  options?: Omit<RequirePermissionOptions, 'getResourceId'>
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const {
    getContext,
    onForbidden = defaultForbiddenHandler,
  } = options || {};

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.flexAuth) {
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'FlexAuth middleware not initialized',
          code: 'FLEXAUTH_NOT_INITIALIZED',
        });
        return;
      }

      // Build context
      const context: Record<string, unknown> = {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      };

      if (getContext) {
        const customContext = getContext(req);
        Object.assign(context, customContext);
      }

      // Check each permission until one passes
      for (const check of checks) {
        const allowed = await req.flexAuth.can(
          check.action,
          check.resource,
          context
        );

        if (allowed) {
          next();
          return;
        }
      }

      // None of the permissions were granted
      const permList = checks
        .map((c) => `${c.action}:${c.resource}`)
        .join(', ');
      onForbidden(req, res, `None of the required permissions granted: ${permList}`);
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Create a permission guard that requires all of the specified permissions
 *
 * @param checks - Array of action/resource pairs to check
 * @param options - Additional options for the middleware
 *
 * @example
 * ```typescript
 * // User needs both 'read' AND 'update' on 'case'
 * app.put('/cases/:id', requireAllPermissions([
 *   { action: 'read', resource: 'case' },
 *   { action: 'update', resource: 'case' }
 * ]), async (req, res) => {
 *   // User has all required permissions
 * });
 * ```
 */
export function requireAllPermissions(
  checks: Array<{ action: string; resource: string }>,
  options?: Omit<RequirePermissionOptions, 'getResourceId'>
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const {
    getContext,
    onForbidden = defaultForbiddenHandler,
  } = options || {};

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.flexAuth) {
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'FlexAuth middleware not initialized',
          code: 'FLEXAUTH_NOT_INITIALIZED',
        });
        return;
      }

      // Build context
      const context: Record<string, unknown> = {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      };

      if (getContext) {
        const customContext = getContext(req);
        Object.assign(context, customContext);
      }

      // Check all permissions
      for (const check of checks) {
        const allowed = await req.flexAuth.can(
          check.action,
          check.resource,
          context
        );

        if (!allowed) {
          onForbidden(
            req,
            res,
            `Permission denied: ${check.action} on ${check.resource}`
          );
          return;
        }
      }

      // All permissions granted
      next();
    } catch (error) {
      next(error);
    }
  };
}
