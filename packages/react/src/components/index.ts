/**
 * FlexAuth React Components
 * Export all UI components for permission-based rendering
 */

// Can components for conditional rendering
export {
  Can,
  CanAll,
  CanAny,
  Cannot,
  withCan,
  type CanProps,
  type CanAllProps,
  type CanAnyProps,
  type CannotProps,
} from './can';

// Protected route components
export {
  ProtectedRoute,
  ProtectedRouteAll,
  ProtectedRouteAny,
  RequireSuperAdmin,
  type ProtectedRouteProps,
  type ProtectedRouteAllProps,
  type ProtectedRouteAnyProps,
  type RequireSuperAdminProps,
} from './protected-route';
