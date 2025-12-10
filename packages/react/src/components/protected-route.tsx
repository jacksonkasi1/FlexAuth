/**
 * ProtectedRoute Component
 * Protect routes based on permissions using React Router
 */

import { type ReactNode } from "react";
import { useCan, useCanAll, useCanAny } from "../hooks/use-can";
import { useFlexAuth } from "../provider";

/**
 * Props for the ProtectedRoute component
 */
export interface ProtectedRouteProps {
  /** Action to check (e.g., 'read', 'update', 'access') */
  action: string;

  /** Resource to check (e.g., 'admin_panel', 'settings') */
  resource: string;

  /** Content to render if permission is granted */
  children: ReactNode;

  /**
   * Where to redirect if permission is denied
   * If not provided, will render the fallback instead
   */
  redirectTo?: string;

  /**
   * Content to render if permission is denied and no redirectTo is provided
   * Default: null
   */
  fallback?: ReactNode;

  /**
   * Content to render while permissions are loading
   * Default: null
   */
  loadingFallback?: ReactNode;
}

/**
 * ProtectedRoute component
 * Protects a route by checking permissions before rendering
 *
 * @example
 * ```tsx
 * // Basic usage with React Router
 * import { Routes, Route } from 'react-router-dom';
 *
 * <Routes>
 *   <Route
 *     path="/admin"
 *     element={
 *       <ProtectedRoute
 *         action="access"
 *         resource="admin_panel"
 *         redirectTo="/unauthorized"
 *       >
 *         <AdminPanel />
 *       </ProtectedRoute>
 *     }
 *   />
 * </Routes>
 *
 * // With loading state
 * <ProtectedRoute
 *   action="read"
 *   resource="dashboard"
 *   loadingFallback={<PageSkeleton />}
 *   fallback={<AccessDenied />}
 * >
 *   <Dashboard />
 * </ProtectedRoute>
 * ```
 */
export function ProtectedRoute({
  action,
  resource,
  children,
  redirectTo,
  fallback = null,
  loadingFallback = null,
}: ProtectedRouteProps): JSX.Element {
  const { loading } = useFlexAuth();
  const allowed = useCan(action, resource);

  // Show loading state
  if (loading) {
    return <>{loadingFallback}</>;
  }

  // Check permission
  if (!allowed) {
    // If redirectTo is provided, try to redirect
    if (redirectTo) {
      // Try to use React Router's Navigate if available
      try {
        // Dynamic import to avoid requiring react-router-dom as a hard dependency
        const { Navigate, useLocation } = require("react-router-dom");
        const location = useLocation();

        return <Navigate to={redirectTo} state={{ from: location }} replace />;
      } catch {
        // React Router not available, fall back to window.location
        if (typeof window !== "undefined") {
          window.location.href = redirectTo;
        }
        return <>{fallback}</>;
      }
    }

    // No redirect, show fallback
    return <>{fallback}</>;
  }

  // Permission granted
  return <>{children}</>;
}

/**
 * Props for the ProtectedRouteAll component
 */
export interface ProtectedRouteAllProps {
  /** Array of permission checks - all must pass */
  checks: Array<{ action: string; resource: string }>;

  /** Content to render if all permissions are granted */
  children: ReactNode;

  /** Where to redirect if any permission is denied */
  redirectTo?: string;

  /** Content to render if any permission is denied and no redirectTo is provided */
  fallback?: ReactNode;

  /** Content to render while permissions are loading */
  loadingFallback?: ReactNode;
}

/**
 * ProtectedRouteAll component
 * Protects a route requiring ALL specified permissions
 *
 * @example
 * ```tsx
 * <ProtectedRouteAll
 *   checks={[
 *     { action: 'access', resource: 'admin_panel' },
 *     { action: 'manage', resource: 'users' },
 *   ]}
 *   redirectTo="/unauthorized"
 * >
 *   <UserManagement />
 * </ProtectedRouteAll>
 * ```
 */
export function ProtectedRouteAll({
  checks,
  children,
  redirectTo,
  fallback = null,
  loadingFallback = null,
}: ProtectedRouteAllProps): JSX.Element {
  const { loading } = useFlexAuth();
  const allowed = useCanAll(checks);

  if (loading) {
    return <>{loadingFallback}</>;
  }

  if (!allowed) {
    if (redirectTo) {
      try {
        const { Navigate, useLocation } = require("react-router-dom");
        const location = useLocation();

        return <Navigate to={redirectTo} state={{ from: location }} replace />;
      } catch {
        if (typeof window !== "undefined") {
          window.location.href = redirectTo;
        }
        return <>{fallback}</>;
      }
    }

    return <>{fallback}</>;
  }

  return <>{children}</>;
}

/**
 * Props for the ProtectedRouteAny component
 */
export interface ProtectedRouteAnyProps {
  /** Array of permission checks - at least one must pass */
  checks: Array<{ action: string; resource: string }>;

  /** Content to render if at least one permission is granted */
  children: ReactNode;

  /** Where to redirect if all permissions are denied */
  redirectTo?: string;

  /** Content to render if all permissions are denied and no redirectTo is provided */
  fallback?: ReactNode;

  /** Content to render while permissions are loading */
  loadingFallback?: ReactNode;
}

/**
 * ProtectedRouteAny component
 * Protects a route requiring AT LEAST ONE of the specified permissions
 *
 * @example
 * ```tsx
 * <ProtectedRouteAny
 *   checks={[
 *     { action: 'read', resource: 'cases' },
 *     { action: 'read', resource: 'documents' },
 *   ]}
 *   fallback={<NoAccess />}
 * >
 *   <ContentBrowser />
 * </ProtectedRouteAny>
 * ```
 */
export function ProtectedRouteAny({
  checks,
  children,
  redirectTo,
  fallback = null,
  loadingFallback = null,
}: ProtectedRouteAnyProps): JSX.Element {
  const { loading } = useFlexAuth();
  const allowed = useCanAny(checks);

  if (loading) {
    return <>{loadingFallback}</>;
  }

  if (!allowed) {
    if (redirectTo) {
      try {
        const { Navigate, useLocation } = require("react-router-dom");
        const location = useLocation();

        return <Navigate to={redirectTo} state={{ from: location }} replace />;
      } catch {
        if (typeof window !== "undefined") {
          window.location.href = redirectTo;
        }
        return <>{fallback}</>;
      }
    }

    return <>{fallback}</>;
  }

  return <>{children}</>;
}

/**
 * Props for the RequireSuperAdmin component
 */
export interface RequireSuperAdminProps {
  /** Content to render if user is super admin */
  children: ReactNode;

  /** Where to redirect if user is not super admin */
  redirectTo?: string;

  /** Content to render if user is not super admin and no redirectTo is provided */
  fallback?: ReactNode;

  /** Content to render while checking super admin status */
  loadingFallback?: ReactNode;
}

/**
 * RequireSuperAdmin component
 * Protects content that requires super admin access
 *
 * @example
 * ```tsx
 * <RequireSuperAdmin
 *   redirectTo="/forbidden"
 *   loadingFallback={<Spinner />}
 * >
 *   <SuperAdminDashboard />
 * </RequireSuperAdmin>
 * ```
 */
export function RequireSuperAdmin({
  children,
  redirectTo,
  fallback = null,
  loadingFallback = null,
}: RequireSuperAdminProps): JSX.Element {
  const { isSuperAdmin, loading } = useFlexAuth();

  if (loading) {
    return <>{loadingFallback}</>;
  }

  if (!isSuperAdmin) {
    if (redirectTo) {
      try {
        const { Navigate, useLocation } = require("react-router-dom");
        const location = useLocation();

        return <Navigate to={redirectTo} state={{ from: location }} replace />;
      } catch {
        if (typeof window !== "undefined") {
          window.location.href = redirectTo;
        }
        return <>{fallback}</>;
      }
    }

    return <>{fallback}</>;
  }

  return <>{children}</>;
}
