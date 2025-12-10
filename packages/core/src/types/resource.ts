/**
 * Resource represents an entity being protected
 * Examples: document, case, user, project
 */

/**
 * Resource definition - developer-defined at configuration time
 */
export interface ResourceDefinition {
  /** Unique key for the resource (e.g., 'case', 'document') */
  key: string;

  /** Human-readable display name */
  displayName: string;

  /** Optional description */
  description?: string;

  /** Optional icon identifier for UI */
  icon?: string;

  /** Optional category for grouping (e.g., 'Medical', 'Admin') */
  category?: string;

  /** List of action keys that apply to this resource */
  actions?: string[];

  /** Whether the resource is currently active */
  isActive?: boolean;
}

/**
 * Resource stored in database
 */
export interface Resource {
  id: string;
  key: string;
  displayName: string;
  description: string | null;
  icon: string | null;
  category: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create a resource definition with defaults
 */
export function createResourceDefinition(
  key: string,
  displayName: string,
  options?: Partial<Omit<ResourceDefinition, 'key' | 'displayName'>>
): ResourceDefinition {
  return {
    key,
    displayName,
    description: options?.description,
    icon: options?.icon,
    category: options?.category,
    actions: options?.actions ?? [],
    isActive: options?.isActive ?? true,
  };
}

/**
 * Validate resource key format
 * Must be lowercase, alphanumeric with underscores, no spaces
 */
export function isValidResourceKey(key: string): boolean {
  return /^[a-z][a-z0-9_]*$/.test(key);
}

/**
 * Check if value is a valid ResourceDefinition
 */
export function isResourceDefinition(value: unknown): value is ResourceDefinition {
  return (
    typeof value === 'object' &&
    value !== null &&
    'key' in value &&
    typeof (value as ResourceDefinition).key === 'string' &&
    'displayName' in value &&
    typeof (value as ResourceDefinition).displayName === 'string'
  );
}
