/**
 * FlexAuth React Hooks
 * Export all hooks for permission checking
 */

// useCan and related hooks
export {
  useCan,
  useCanAll,
  useCanAny,
  usePermission,
  useIsSuperAdmin,
} from './use-can';

// usePermissions and related hooks
export {
  usePermissions,
  useResourcePermissions,
  type UsePermissionsResult,
} from './use-permissions';
