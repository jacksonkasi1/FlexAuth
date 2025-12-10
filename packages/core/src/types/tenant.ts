/**
 * Tenant represents an organization/hospital/company in a multi-tenant system
 * Each tenant has its own roles, permissions, and subjects
 */

/**
 * Tenant settings configuration
 */
export interface TenantSettings {
  /** Whether sharing requires approval */
  requireApprovalForShare?: boolean;

  /** Whether downloads require approval */
  requireApprovalForDownload?: boolean;

  /** Hours before sending approval reminder */
  approvalReminderHours?: number;

  /** Any additional tenant-specific settings */
  [key: string]: unknown;
}

/**
 * Tenant definition input - used when creating/updating tenants
 */
export interface TenantInput {
  /** Unique key for the tenant (e.g., 'hospital_123') */
  key: string;

  /** Human-readable name */
  name: string;

  /** Tenant settings */
  settings?: TenantSettings;
}

/**
 * Tenant stored in database
 */
export interface Tenant {
  id: string;
  key: string;
  name: string;
  settings: TenantSettings;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Tenant with summary stats
 */
export interface TenantWithStats extends Tenant {
  /** Number of roles in this tenant */
  roleCount: number;

  /** Number of subjects assigned to this tenant */
  subjectCount: number;

  /** Number of super admins in this tenant */
  superAdminCount: number;
}

/**
 * Create a tenant input with defaults
 */
export function createTenantInput(
  key: string,
  name: string,
  settings?: TenantSettings
): TenantInput {
  return {
    key,
    name,
    settings: settings ?? {},
  };
}

/**
 * Validate tenant key format
 * Must be lowercase, alphanumeric with underscores, no spaces
 */
export function isValidTenantKey(key: string): boolean {
  return /^[a-z][a-z0-9_]*$/.test(key);
}

/**
 * Check if value is a valid TenantInput
 */
export function isTenantInput(value: unknown): value is TenantInput {
  return (
    typeof value === 'object' &&
    value !== null &&
    'key' in value &&
    typeof (value as TenantInput).key === 'string' &&
    'name' in value &&
    typeof (value as TenantInput).name === 'string'
  );
}

/**
 * Get a setting value from tenant with default fallback
 */
export function getTenantSetting<K extends keyof TenantSettings>(
  tenant: Tenant,
  key: K,
  defaultValue: TenantSettings[K]
): TenantSettings[K] {
  const value = tenant.settings[key];
  return value !== undefined ? value : defaultValue;
}

/**
 * Merge tenant settings with defaults
 */
export function mergeTenantSettings(
  existing: TenantSettings,
  updates: Partial<TenantSettings>
): TenantSettings {
  return {
    ...existing,
    ...updates,
  };
}
