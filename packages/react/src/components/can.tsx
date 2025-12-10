/**
 * Can Component
 * Conditionally render content based on permissions
 */

import React, { type ReactNode } from 'react';
import { useCan, useCanAll, useCanAny } from '../hooks/use-can';

/**
 * Props for the Can component
 */
export interface CanProps {
  /** Action to check (e.g., 'read', 'update', 'delete') */
  action: string;

  /** Resource to check (e.g., 'document', 'case') */
  resource: string;

  /** Content to render if permission is granted */
  children: ReactNode;

  /** Optional content to render if permission is denied */
  fallback?: ReactNode;

  /**
   * Render prop alternative to children
   * Receives the permission result as argument
   */
  render?: (can: boolean) => ReactNode;
}

/**
 * Can component
 * Conditionally renders children based on permission check
 *
 * @example
 * ```tsx
 * // Basic usage - render content if allowed
 * <Can action="edit" resource="document">
 *   <EditButton />
 * </Can>
 *
 * // With fallback for denied
 * <Can action="delete" resource="case" fallback={<DisabledButton />}>
 *   <DeleteButton />
 * </Can>
 *
 * // Using render prop
 * <Can
 *   action="update"
 *   resource="document"
 *   render={(can) => (
 *     <button disabled={!can}>
 *       {can ? 'Edit' : 'No Access'}
 *     </button>
 *   )}
 * />
 * ```
 */
export function Can({
  action,
  resource,
  children,
  fallback = null,
  render,
}: CanProps): JSX.Element {
  const allowed = useCan(action, resource);

  // If render prop is provided, use it
  if (render) {
    return <>{render(allowed)}</>;
  }

  // Otherwise, render children or fallback based on permission
  return <>{allowed ? children : fallback}</>;
}

/**
 * Props for the CanAll component
 */
export interface CanAllProps {
  /** Array of permission checks - all must pass */
  checks: Array<{ action: string; resource: string }>;

  /** Content to render if all permissions are granted */
  children: ReactNode;

  /** Optional content to render if any permission is denied */
  fallback?: ReactNode;
}

/**
 * CanAll component
 * Renders children only if ALL specified permissions are granted
 *
 * @example
 * ```tsx
 * <CanAll checks={[
 *   { action: 'read', resource: 'case' },
 *   { action: 'update', resource: 'case' },
 *   { action: 'approve', resource: 'case' },
 * ]}>
 *   <CaseAdminPanel />
 * </CanAll>
 * ```
 */
export function CanAll({
  checks,
  children,
  fallback = null,
}: CanAllProps): JSX.Element {
  const allowed = useCanAll(checks);

  return <>{allowed ? children : fallback}</>;
}

/**
 * Props for the CanAny component
 */
export interface CanAnyProps {
  /** Array of permission checks - at least one must pass */
  checks: Array<{ action: string; resource: string }>;

  /** Content to render if at least one permission is granted */
  children: ReactNode;

  /** Optional content to render if all permissions are denied */
  fallback?: ReactNode;
}

/**
 * CanAny component
 * Renders children if AT LEAST ONE of the specified permissions is granted
 *
 * @example
 * ```tsx
 * <CanAny checks={[
 *   { action: 'read', resource: 'case' },
 *   { action: 'read', resource: 'document' },
 * ]}>
 *   <ContentSection />
 * </CanAny>
 * ```
 */
export function CanAny({
  checks,
  children,
  fallback = null,
}: CanAnyProps): JSX.Element {
  const allowed = useCanAny(checks);

  return <>{allowed ? children : fallback}</>;
}

/**
 * Props for the Cannot component
 */
export interface CannotProps {
  /** Action to check (e.g., 'read', 'update', 'delete') */
  action: string;

  /** Resource to check (e.g., 'document', 'case') */
  resource: string;

  /** Content to render if permission is DENIED */
  children: ReactNode;
}

/**
 * Cannot component
 * Inverse of Can - renders children only if permission is DENIED
 * Useful for showing "access denied" messages or upgrade prompts
 *
 * @example
 * ```tsx
 * <Cannot action="access" resource="premium_feature">
 *   <UpgradePrompt />
 * </Cannot>
 * ```
 */
export function Cannot({
  action,
  resource,
  children,
}: CannotProps): JSX.Element {
  const allowed = useCan(action, resource);

  return <>{allowed ? null : children}</>;
}

/**
 * Higher-order component to wrap a component with permission checking
 *
 * @param action - Action to check
 * @param resource - Resource to check
 * @param options - Additional options
 * @returns HOC that wraps the component with permission checking
 *
 * @example
 * ```tsx
 * const ProtectedEditButton = withCan('edit', 'document')(EditButton);
 *
 * // With fallback
 * const ProtectedDeleteButton = withCan('delete', 'document', {
 *   fallback: <DisabledButton />
 * })(DeleteButton);
 * ```
 */
export function withCan<P extends object>(
  action: string,
  resource: string,
  options?: { fallback?: ReactNode }
) {
  return function WithCanHOC(
    WrappedComponent: React.ComponentType<P>
  ): React.FC<P> {
    const WithCanComponent: React.FC<P> = (props: P) => {
      return (
        <Can action={action} resource={resource} fallback={options?.fallback}>
          <WrappedComponent {...props} />
        </Can>
      );
    };

    // Set display name for debugging
    const wrappedName =
      WrappedComponent.displayName || WrappedComponent.name || 'Component';
    WithCanComponent.displayName = `WithCan(${wrappedName})`;

    return WithCanComponent;
  };
}
