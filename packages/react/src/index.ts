/**
 * FlexAuth React Integration
 * Provider, hooks, and components for React applications
 *
 * @packageDocumentation
 */

// Provider and context
export {
  FlexAuthProvider,
  useFlexAuth,
  FlexAuthContext,
  type FlexAuthProviderProps,
  type FlexAuthContextValue,
  type PermissionsMap,
} from './provider';

// Hooks
export {
  // Permission checking hooks
  useCan,
  useCanAll,
  useCanAny,
  usePermission,
  useIsSuperAdmin,

  // Full permissions access
  usePermissions,
  useResourcePermissions,
  type UsePermissionsResult,
} from './hooks';

// Components
export {
  // Conditional rendering
  Can,
  CanAll,
  CanAny,
  Cannot,
  withCan,
  type CanProps,
  type CanAllProps,
  type CanAnyProps,
  type CannotProps,

  // Route protection
  ProtectedRoute,
  ProtectedRouteAll,
  ProtectedRouteAny,
  RequireSuperAdmin,
  type ProtectedRouteProps,
  type ProtectedRouteAllProps,
  type ProtectedRouteAnyProps,
  type RequireSuperAdminProps,
} from './components';
