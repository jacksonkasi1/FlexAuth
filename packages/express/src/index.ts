/**
 * FlexAuth Express Integration
 * Middleware and helpers for Express.js
 *
 * @packageDocumentation
 */

// Main middleware
export {
  flexAuthMiddleware,
  createFlexAuthMiddleware,
  type FlexAuthMiddlewareOptions,
  type FlexAuthRequest,
} from './middleware';

// Permission guards
export {
  requirePermission,
  requireAnyPermission,
  requireAllPermissions,
  type RequirePermissionOptions,
} from './require-permission';

// Super admin guards
export {
  requireSuperAdmin,
  requireSuperAdminOrPermission,
  createSuperAdminChecker,
  type RequireSuperAdminOptions,
} from './require-super-admin';
