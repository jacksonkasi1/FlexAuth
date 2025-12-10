/**
 * FlexAuth Hono Integration
 * Middleware and guards for Hono.js applications
 *
 * @packageDocumentation
 */

// Main middleware
export {
  flexAuthMiddleware,
  createFlexAuthMiddleware,
  type FlexAuthContext,
  type FlexAuthMiddlewareOptions,
} from './middleware';

// Permission guards
export {
  requirePermission,
  type RequirePermissionOptions,
} from './require-permission';

// Super admin guards
export {
  requireSuperAdmin,
  requireSuperAdminOrPermission,
  type RequireSuperAdminOptions,
} from './require-super-admin';
