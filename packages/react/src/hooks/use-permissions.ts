/**
 * usePermissions Hook
 * Hook to access the full permissions state and utilities
 */

import { useFlexAuth, type PermissionsMap } from '../provider';

/**
 * Permissions state and utilities
 */
export interface UsePermissionsResult {
  /** Full permissions map (resource -> action -> allowed) */
  permissions: PermissionsMap;

  /** Whether permissions are currently loading */
  loading: boolean;

  /** Error if permissions failed to load */
  error: Error | null;

  /** Refresh permissions from the server */
  refresh: () => Promise<void>;

  /**
   * Get all allowed actions for a resource
   * @param resource - The resource to get actions for
   * @returns Array of action keys that are allowed
   */
  getAllowedActions: (resource: string) => string[];

  /**
   * Get all resources the user has access to
   * @returns Array of resource keys the user has at least one permission for
   */
  getAccessibleResources: () => string[];

  /**
   * Check if user has any permission on a resource
   * @param resource - The resource to check
   * @returns Whether the user has at least one permission on the resource
   */
  hasAnyPermissionOn: (resource: string) => boolean;

  /**
   * Get permission count summary
   * @returns Object with total, allowed, and denied counts
   */
  getPermissionSummary: () => {
    total: number;
    allowed: number;
    denied: number;
  };
}

/**
 * Hook to access the full permissions state and utilities
 * Provides more detailed access to permissions than useCan
 *
 * @returns UsePermissionsResult - Permissions state and utility functions
 *
 * @example
 * ```tsx
 * function PermissionsDebugger() {
 *   const { permissions, loading, error, refresh } = usePermissions();
 *
 *   if (loading) {
 *     return <div>Loading permissions...</div>;
 *   }
 *
 *   if (error) {
 *     return (
 *       <div>
 *         Error: {error.message}
 *         <button onClick={refresh}>Retry</button>
 *       </div>
 *     );
 *   }
 *
 *   return (
 *     <pre>{JSON.stringify(permissions, null, 2)}</pre>
 *   );
 * }
 * ```
 *
 * @example
 * ```tsx
 * function ResourceAccessList() {
 *   const { getAccessibleResources, getAllowedActions } = usePermissions();
 *
 *   const resources = getAccessibleResources();
 *
 *   return (
 *     <ul>
 *       {resources.map(resource => (
 *         <li key={resource}>
 *           {resource}: {getAllowedActions(resource).join(', ')}
 *         </li>
 *       ))}
 *     </ul>
 *   );
 * }
 * ```
 */
export function usePermissions(): UsePermissionsResult {
  const { permissions, loading, error, refresh } = useFlexAuth();

  /**
   * Get all allowed actions for a resource
   */
  const getAllowedActions = (resource: string): string[] => {
    const resourcePerms = permissions[resource];

    if (!resourcePerms) {
      return [];
    }

    return Object.entries(resourcePerms)
      .filter(([, allowed]) => allowed)
      .map(([action]) => action);
  };

  /**
   * Get all resources the user has access to
   */
  const getAccessibleResources = (): string[] => {
    return Object.entries(permissions)
      .filter(([, actions]) => {
        return Object.values(actions).some((allowed) => allowed);
      })
      .map(([resource]) => resource);
  };

  /**
   * Check if user has any permission on a resource
   */
  const hasAnyPermissionOn = (resource: string): boolean => {
    const resourcePerms = permissions[resource];

    if (!resourcePerms) {
      return false;
    }

    return Object.values(resourcePerms).some((allowed) => allowed);
  };

  /**
   * Get permission count summary
   */
  const getPermissionSummary = (): {
    total: number;
    allowed: number;
    denied: number;
  } => {
    let total = 0;
    let allowed = 0;
    let denied = 0;

    for (const actions of Object.values(permissions)) {
      for (const isAllowed of Object.values(actions)) {
        total++;
        if (isAllowed) {
          allowed++;
        } else {
          denied++;
        }
      }
    }

    return { total, allowed, denied };
  };

  return {
    permissions,
    loading,
    error,
    refresh,
    getAllowedActions,
    getAccessibleResources,
    hasAnyPermissionOn,
    getPermissionSummary,
  };
}

/**
 * Hook to get permissions for a specific resource
 *
 * @param resource - The resource to get permissions for
 * @returns Object with actions and their allowed status
 *
 * @example
 * ```tsx
 * function DocumentPermissions() {
 *   const { actions, loading } = useResourcePermissions('document');
 *
 *   if (loading) {
 *     return <Skeleton />;
 *   }
 *
 *   return (
 *     <div>
 *       <p>Can read: {actions.read ? 'Yes' : 'No'}</p>
 *       <p>Can update: {actions.update ? 'Yes' : 'No'}</p>
 *       <p>Can delete: {actions.delete ? 'Yes' : 'No'}</p>
 *     </div>
 *   );
 * }
 * ```
 */
export function useResourcePermissions(resource: string): {
  actions: Record<string, boolean>;
  loading: boolean;
  error: Error | null;
} {
  const { permissions, loading, error } = useFlexAuth();

  return {
    actions: permissions[resource] || {},
    loading,
    error,
  };
}
