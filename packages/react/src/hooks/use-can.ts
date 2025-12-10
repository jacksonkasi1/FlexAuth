/**
 * useCan Hook
 * Simple hook to check if user has a specific permission
 */

import { useFlexAuth } from '../provider';

/**
 * Check if user can perform an action on a resource
 * Returns false while permissions are loading
 *
 * @param action - The action to check (e.g., 'read', 'update', 'delete')
 * @param resource - The resource to check (e.g., 'document', 'case')
 * @returns boolean - Whether the user has the permission
 *
 * @example
 * ```tsx
 * function EditButton() {
 *   const canEdit = useCan('edit', 'document');
 *
 *   if (!canEdit) {
 *     return null;
 *   }
 *
 *   return <button>Edit</button>;
 * }
 * ```
 *
 * @example
 * ```tsx
 * function DocumentActions({ documentId }: { documentId: string }) {
 *   const canRead = useCan('read', 'document');
 *   const canUpdate = useCan('update', 'document');
 *   const canDelete = useCan('delete', 'document');
 *
 *   return (
 *     <div>
 *       {canRead && <ViewButton id={documentId} />}
 *       {canUpdate && <EditButton id={documentId} />}
 *       {canDelete && <DeleteButton id={documentId} />}
 *     </div>
 *   );
 * }
 * ```
 */
export function useCan(action: string, resource: string): boolean {
  const { can, loading } = useFlexAuth();

  // Return false while loading to prevent flash of content
  if (loading) {
    return false;
  }

  return can(action, resource);
}

/**
 * Check if user can perform all specified actions
 * Returns false while permissions are loading
 *
 * @param checks - Array of action/resource pairs to check
 * @returns boolean - Whether the user has all permissions
 *
 * @example
 * ```tsx
 * function AdminPanel() {
 *   const hasAllAdminPerms = useCanAll([
 *     { action: 'read', resource: 'users' },
 *     { action: 'update', resource: 'settings' },
 *     { action: 'manage', resource: 'roles' },
 *   ]);
 *
 *   if (!hasAllAdminPerms) {
 *     return <AccessDenied />;
 *   }
 *
 *   return <AdminDashboard />;
 * }
 * ```
 */
export function useCanAll(
  checks: Array<{ action: string; resource: string }>
): boolean {
  const { canAll, loading } = useFlexAuth();

  if (loading) {
    return false;
  }

  return canAll(checks);
}

/**
 * Check if user can perform any of the specified actions
 * Returns false while permissions are loading
 *
 * @param checks - Array of action/resource pairs to check
 * @returns boolean - Whether the user has at least one permission
 *
 * @example
 * ```tsx
 * function ContentSection() {
 *   // Show section if user can read either cases or documents
 *   const canViewContent = useCanAny([
 *     { action: 'read', resource: 'case' },
 *     { action: 'read', resource: 'document' },
 *   ]);
 *
 *   if (!canViewContent) {
 *     return <NoContentAccess />;
 *   }
 *
 *   return <ContentBrowser />;
 * }
 * ```
 */
export function useCanAny(
  checks: Array<{ action: string; resource: string }>
): boolean {
  const { canAny, loading } = useFlexAuth();

  if (loading) {
    return false;
  }

  return canAny(checks);
}

/**
 * Hook that returns permission state with loading status
 * Useful when you need to show different UI while loading
 *
 * @param action - The action to check
 * @param resource - The resource to check
 * @returns Object with allowed, loading, and error states
 *
 * @example
 * ```tsx
 * function ConditionalButton() {
 *   const { allowed, loading } = usePermission('delete', 'document');
 *
 *   if (loading) {
 *     return <ButtonSkeleton />;
 *   }
 *
 *   if (!allowed) {
 *     return <DisabledButton tooltip="You don't have permission" />;
 *   }
 *
 *   return <DeleteButton />;
 * }
 * ```
 */
export function usePermission(
  action: string,
  resource: string
): {
  allowed: boolean;
  loading: boolean;
  error: Error | null;
} {
  const { can, loading, error } = useFlexAuth();

  return {
    allowed: loading ? false : can(action, resource),
    loading,
    error,
  };
}

/**
 * Hook to check super admin status
 *
 * @returns boolean - Whether the current user is a super admin
 *
 * @example
 * ```tsx
 * function SuperAdminBadge() {
 *   const isSuperAdmin = useIsSuperAdmin();
 *
 *   if (!isSuperAdmin) {
 *     return null;
 *   }
 *
 *   return <Badge variant="gold">Super Admin</Badge>;
 * }
 * ```
 */
export function useIsSuperAdmin(): boolean {
  const { isSuperAdmin, loading } = useFlexAuth();

  if (loading) {
    return false;
  }

  return isSuperAdmin;
}
