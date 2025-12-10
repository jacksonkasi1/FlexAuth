/**
 * FlexAuth Utilities
 * Export all utility functions and error classes
 */

// Error classes
export {
  FlexAuthError,
  ConfigurationError,
  PermissionDeniedError,
  NotFoundError,
  ValidationError,
  DatabaseError,
  CacheError,
  ConditionError,
  SuperAdminRequiredError,
  TenantRequiredError,
  isFlexAuthError,
  isPermissionDeniedError,
  getUserFriendlyMessage,
} from './errors';
