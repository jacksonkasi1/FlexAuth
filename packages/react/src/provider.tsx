/**
 * FlexAuth React Provider
 * Provides permission state and helpers to React components
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";

/**
 * Permissions map type
 * Nested map of resource -> action -> allowed
 */
export type PermissionsMap = Record<string, Record<string, boolean>>;

/**
 * FlexAuth context value
 */
export interface FlexAuthContextValue {
  /** Current permissions map */
  permissions: PermissionsMap;

  /** Whether permissions are currently loading */
  loading: boolean;

  /** Error if permissions failed to load */
  error: Error | null;

  /** Whether the current user is a super admin */
  isSuperAdmin: boolean;

  /**
   * Check if user can perform action on resource
   * Returns false while loading
   */
  can: (action: string, resource: string) => boolean;

  /**
   * Check if user can perform all specified actions
   * Returns false while loading or if any check fails
   */
  canAll: (checks: Array<{ action: string; resource: string }>) => boolean;

  /**
   * Check if user can perform any of the specified actions
   * Returns false while loading or if all checks fail
   */
  canAny: (checks: Array<{ action: string; resource: string }>) => boolean;

  /**
   * Refresh permissions from the server
   */
  refresh: () => Promise<void>;
}

/**
 * FlexAuth context
 */
const FlexAuthContext = createContext<FlexAuthContextValue | null>(null);

/**
 * Props for FlexAuthProvider
 */
export interface FlexAuthProviderProps {
  /** Child components */
  children: ReactNode;

  /**
   * API endpoint to fetch permissions from
   * Default: '/api/permissions/me'
   */
  permissionsEndpoint?: string;

  /**
   * Custom fetcher function
   * Use this if you need custom headers, authentication, etc.
   * Should return { permissions: PermissionsMap, isSuperAdmin?: boolean }
   */
  fetcher?: () => Promise<{
    permissions: PermissionsMap;
    isSuperAdmin?: boolean;
  }>;

  /**
   * Initial permissions (useful for SSR)
   */
  initialPermissions?: PermissionsMap;

  /**
   * Initial super admin status (useful for SSR)
   */
  initialIsSuperAdmin?: boolean;

  /**
   * Callback when permission check fails
   * Useful for analytics or logging
   */
  onPermissionDenied?: (action: string, resource: string) => void;

  /**
   * Auto refresh interval in milliseconds
   * Set to 0 to disable auto refresh
   */
  refreshInterval?: number;

  /**
   * Whether to fetch permissions on mount
   * Default: true
   */
  fetchOnMount?: boolean;
}

/**
 * FlexAuthProvider component
 * Provides permission state and helpers to child components
 *
 * @example
 * ```tsx
 * // Basic usage
 * <FlexAuthProvider>
 *   <App />
 * </FlexAuthProvider>
 *
 * // With custom endpoint
 * <FlexAuthProvider permissionsEndpoint="/api/v1/my-permissions">
 *   <App />
 * </FlexAuthProvider>
 *
 * // With custom fetcher
 * <FlexAuthProvider fetcher={async () => {
 *   const res = await fetch('/api/permissions', {
 *     headers: { Authorization: `Bearer ${token}` }
 *   });
 *   return res.json();
 * }}>
 *   <App />
 * </FlexAuthProvider>
 *
 * // With auto refresh
 * <FlexAuthProvider refreshInterval={60000}>
 *   <App />
 * </FlexAuthProvider>
 * ```
 */
export function FlexAuthProvider({
  children,
  permissionsEndpoint = "/api/permissions/me",
  fetcher,
  initialPermissions = {},
  initialIsSuperAdmin = false,
  onPermissionDenied,
  refreshInterval = 0,
  fetchOnMount = true,
}: FlexAuthProviderProps): JSX.Element {
  // State
  const [permissions, setPermissions] =
    useState<PermissionsMap>(initialPermissions);
  const [loading, setLoading] = useState<boolean>(fetchOnMount);
  const [error, setError] = useState<Error | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] =
    useState<boolean>(initialIsSuperAdmin);

  /**
   * Fetch permissions from the server
   */
  const fetchPermissions = useCallback(async (): Promise<void> => {
    try {
      setLoading(true);
      setError(null);

      let data: { permissions: PermissionsMap; isSuperAdmin?: boolean };

      if (fetcher) {
        // Use custom fetcher
        data = await fetcher();
      } else {
        // Use default fetch
        const response = await fetch(permissionsEndpoint);

        if (!response.ok) {
          throw new Error(
            `Failed to fetch permissions: ${response.statusText}`,
          );
        }

        data = await response.json();
      }

      // Handle both { permissions: {...} } and direct permissions object
      const perms = data.permissions || data;
      setPermissions(perms as PermissionsMap);
      setIsSuperAdmin(data.isSuperAdmin ?? false);
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error("Failed to fetch permissions");
      setError(error);
      console.error("[FlexAuth] Error fetching permissions:", error);
    } finally {
      setLoading(false);
    }
  }, [permissionsEndpoint, fetcher]);

  /**
   * Check if user can perform action on resource
   */
  const can = useCallback(
    (action: string, resource: string): boolean => {
      // Super admins can do everything
      if (isSuperAdmin) {
        return true;
      }

      // Check permissions map
      const allowed = permissions[resource]?.[action] ?? false;

      // Call callback if denied
      if (!allowed && onPermissionDenied) {
        onPermissionDenied(action, resource);
      }

      return allowed;
    },
    [permissions, isSuperAdmin, onPermissionDenied],
  );

  /**
   * Check if user can perform all specified actions
   */
  const canAll = useCallback(
    (checks: Array<{ action: string; resource: string }>): boolean => {
      return checks.every(({ action, resource }) => can(action, resource));
    },
    [can],
  );

  /**
   * Check if user can perform any of the specified actions
   */
  const canAny = useCallback(
    (checks: Array<{ action: string; resource: string }>): boolean => {
      return checks.some(({ action, resource }) => can(action, resource));
    },
    [can],
  );

  // Fetch permissions on mount
  useEffect(() => {
    if (fetchOnMount) {
      fetchPermissions();
    }
  }, [fetchOnMount, fetchPermissions]);

  // Set up auto refresh
  useEffect(() => {
    if (refreshInterval <= 0) {
      return;
    }

    const intervalId = setInterval(fetchPermissions, refreshInterval);

    return () => {
      clearInterval(intervalId);
    };
  }, [refreshInterval, fetchPermissions]);

  // Memoize context value
  const contextValue = useMemo<FlexAuthContextValue>(
    () => ({
      permissions,
      loading,
      error,
      isSuperAdmin,
      can,
      canAll,
      canAny,
      refresh: fetchPermissions,
    }),
    [
      permissions,
      loading,
      error,
      isSuperAdmin,
      can,
      canAll,
      canAny,
      fetchPermissions,
    ],
  );

  return (
    <FlexAuthContext.Provider value={contextValue}>
      {children}
    </FlexAuthContext.Provider>
  );
}

/**
 * Hook to access FlexAuth context
 * Must be used within a FlexAuthProvider
 *
 * @throws Error if used outside of FlexAuthProvider
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { can, loading } = useFlexAuth();
 *
 *   if (loading) {
 *     return <Spinner />;
 *   }
 *
 *   return (
 *     <div>
 *       {can('edit', 'document') && <EditButton />}
 *     </div>
 *   );
 * }
 * ```
 */
export function useFlexAuth(): FlexAuthContextValue {
  const context = useContext(FlexAuthContext);

  if (!context) {
    throw new Error(
      "useFlexAuth must be used within a FlexAuthProvider. " +
        "Make sure you have wrapped your component tree with <FlexAuthProvider>.",
    );
  }

  return context;
}

/**
 * Export the context for advanced use cases
 */
export { FlexAuthContext };
