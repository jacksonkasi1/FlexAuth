/**
 * FlexAuth Error Classes
 * Custom error types for FlexAuth operations
 */

/**
 * Base FlexAuth error class
 */
export class FlexAuthError extends Error {
  /** Error code for programmatic handling */
  public readonly code: string;

  /** Additional context data */
  public readonly context?: Record<string, unknown>;

  constructor(
    message: string,
    code: string,
    context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'FlexAuthError';
    this.code = code;
    this.context = context;

    // Maintain proper stack trace for where error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, FlexAuthError);
    }
  }

  /**
   * Convert error to JSON representation
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      context: this.context,
    };
  }
}

/**
 * Configuration error - thrown when FlexAuth is misconfigured
 */
export class ConfigurationError extends FlexAuthError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'CONFIGURATION_ERROR', context);
    this.name = 'ConfigurationError';
  }
}

/**
 * Permission denied error - thrown when a permission check fails
 */
export class PermissionDeniedError extends FlexAuthError {
  /** The action that was denied */
  public readonly action: string;

  /** The resource being accessed */
  public readonly resource: string;

  /** The subject who was denied */
  public readonly subjectId: string;

  constructor(
    action: string,
    resource: string,
    subjectId: string,
    reason?: string,
    context?: Record<string, unknown>
  ) {
    super(
      reason || `Permission denied: ${action} on ${resource}`,
      'PERMISSION_DENIED',
      context
    );
    this.name = 'PermissionDeniedError';
    this.action = action;
    this.resource = resource;
    this.subjectId = subjectId;
  }

  toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      action: this.action,
      resource: this.resource,
      subjectId: this.subjectId,
    };
  }
}

/**
 * Not found error - thrown when a resource is not found
 */
export class NotFoundError extends FlexAuthError {
  /** Type of resource not found */
  public readonly resourceType: string;

  /** Identifier of the resource */
  public readonly resourceId: string;

  constructor(
    resourceType: string,
    resourceId: string,
    context?: Record<string, unknown>
  ) {
    super(
      `${resourceType} not found: ${resourceId}`,
      'NOT_FOUND',
      context
    );
    this.name = 'NotFoundError';
    this.resourceType = resourceType;
    this.resourceId = resourceId;
  }

  toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      resourceType: this.resourceType,
      resourceId: this.resourceId,
    };
  }
}

/**
 * Validation error - thrown when input validation fails
 */
export class ValidationError extends FlexAuthError {
  /** Field that failed validation */
  public readonly field?: string;

  /** Validation errors by field */
  public readonly errors?: Record<string, string[]>;

  constructor(
    message: string,
    options?: {
      field?: string;
      errors?: Record<string, string[]>;
      context?: Record<string, unknown>;
    }
  ) {
    super(message, 'VALIDATION_ERROR', options?.context);
    this.name = 'ValidationError';
    this.field = options?.field;
    this.errors = options?.errors;
  }

  toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      field: this.field,
      errors: this.errors,
    };
  }
}

/**
 * Database error - thrown when database operations fail
 */
export class DatabaseError extends FlexAuthError {
  /** Original database error */
  public readonly originalError?: Error;

  constructor(
    message: string,
    originalError?: Error,
    context?: Record<string, unknown>
  ) {
    super(message, 'DATABASE_ERROR', context);
    this.name = 'DatabaseError';
    this.originalError = originalError;
  }
}

/**
 * Cache error - thrown when cache operations fail
 */
export class CacheError extends FlexAuthError {
  /** Cache operation that failed */
  public readonly operation: string;

  constructor(
    message: string,
    operation: string,
    context?: Record<string, unknown>
  ) {
    super(message, 'CACHE_ERROR', context);
    this.name = 'CacheError';
    this.operation = operation;
  }
}

/**
 * Condition evaluation error - thrown when condition evaluation fails
 */
export class ConditionError extends FlexAuthError {
  /** Condition key that failed */
  public readonly conditionKey: string;

  constructor(
    conditionKey: string,
    message: string,
    context?: Record<string, unknown>
  ) {
    super(message, 'CONDITION_ERROR', context);
    this.name = 'ConditionError';
    this.conditionKey = conditionKey;
  }
}

/**
 * Super admin required error
 */
export class SuperAdminRequiredError extends FlexAuthError {
  constructor(context?: Record<string, unknown>) {
    super('Super admin access required', 'SUPER_ADMIN_REQUIRED', context);
    this.name = 'SuperAdminRequiredError';
  }
}

/**
 * Tenant required error
 */
export class TenantRequiredError extends FlexAuthError {
  constructor(context?: Record<string, unknown>) {
    super('Tenant ID is required for this operation', 'TENANT_REQUIRED', context);
    this.name = 'TenantRequiredError';
  }
}

/**
 * Check if an error is a FlexAuth error
 */
export function isFlexAuthError(error: unknown): error is FlexAuthError {
  return error instanceof FlexAuthError;
}

/**
 * Check if an error is a permission denied error
 */
export function isPermissionDeniedError(error: unknown): error is PermissionDeniedError {
  return error instanceof PermissionDeniedError;
}

/**
 * Create a user-friendly error message from a FlexAuth error
 */
export function getUserFriendlyMessage(error: FlexAuthError): string {
  switch (error.code) {
    case 'PERMISSION_DENIED':
      return "You don't have permission to perform this action. Please contact your Admin.";
    case 'NOT_FOUND':
      return 'The requested resource was not found.';
    case 'VALIDATION_ERROR':
      return 'The provided data is invalid. Please check your input.';
    case 'SUPER_ADMIN_REQUIRED':
      return 'This action requires super admin privileges.';
    case 'TENANT_REQUIRED':
      return 'Please select an organization to continue.';
    default:
      return 'An unexpected error occurred. Please try again.';
  }
}
