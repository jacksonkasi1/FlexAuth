/**
 * Action represents an operation that can be performed on a resource
 * Examples: create, read, update, delete, approve, share
 */

/**
 * Action category for UI grouping
 */
export type ActionCategory = 'crud' | 'workflow' | 'custom';

/**
 * Action definition - developer-defined at configuration time
 */
export interface ActionDefinition {
  /** Unique key for the action (e.g., 'create', 'read') */
  key: string;

  /** Human-readable display name */
  displayName: string;

  /** Optional description */
  description?: string;

  /** Category for grouping in UI */
  category?: ActionCategory;

  /** Whether the action is currently active */
  isActive?: boolean;
}

/**
 * Action stored in database
 */
export interface Action {
  id: string;
  key: string;
  displayName: string;
  description: string | null;
  category: ActionCategory | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Standard CRUD actions
 */
export const CRUD_ACTIONS: ActionDefinition[] = [
  { key: 'create', displayName: 'Create', category: 'crud' },
  { key: 'read', displayName: 'Read', category: 'crud' },
  { key: 'update', displayName: 'Update', category: 'crud' },
  { key: 'delete', displayName: 'Delete', category: 'crud' },
];

/**
 * Common workflow actions
 */
export const WORKFLOW_ACTIONS: ActionDefinition[] = [
  { key: 'approve', displayName: 'Approve', category: 'workflow' },
  { key: 'reject', displayName: 'Reject', category: 'workflow' },
  { key: 'share', displayName: 'Share', category: 'workflow' },
  { key: 'download', displayName: 'Download', category: 'workflow' },
  { key: 'upload', displayName: 'Upload', category: 'workflow' },
  { key: 'publish', displayName: 'Publish', category: 'workflow' },
];

/**
 * Create an action definition with defaults
 */
export function createActionDefinition(
  key: string,
  displayName: string,
  options?: Partial<Omit<ActionDefinition, 'key' | 'displayName'>>
): ActionDefinition {
  return {
    key,
    displayName,
    description: options?.description,
    category: options?.category ?? 'custom',
    isActive: options?.isActive ?? true,
  };
}

/**
 * Validate action key format
 * Must be lowercase, alphanumeric with underscores, no spaces
 */
export function isValidActionKey(key: string): boolean {
  return /^[a-z][a-z0-9_]*$/.test(key);
}

/**
 * Check if value is a valid ActionDefinition
 */
export function isActionDefinition(value: unknown): value is ActionDefinition {
  return (
    typeof value === 'object' &&
    value !== null &&
    'key' in value &&
    typeof (value as ActionDefinition).key === 'string' &&
    'displayName' in value &&
    typeof (value as ActionDefinition).displayName === 'string'
  );
}
