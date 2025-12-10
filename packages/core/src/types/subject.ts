/**
 * Subject represents who is requesting access
 * Can be a user, service account, or API key
 */
export type SubjectType = 'user' | 'service' | 'api_key';

/**
 * Subject interface - the entity requesting access
 */
export interface Subject {
  /** Unique identifier for the subject */
  id: string;

  /** Type of subject */
  type: SubjectType;

  /** Optional additional attributes for condition evaluation */
  attributes?: Record<string, unknown>;
}

/**
 * Create a subject from a string ID (defaults to 'user' type)
 */
export function createSubject(id: string, type: SubjectType = 'user'): Subject {
  return { id, type };
}

/**
 * Normalize subject input - accepts string or Subject object
 */
export function normalizeSubject(subject: string | Subject): Subject {
  if (typeof subject === 'string') {
    return createSubject(subject);
  }
  return subject;
}

/**
 * Check if value is a valid Subject
 */
export function isSubject(value: unknown): value is Subject {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof (value as Subject).id === 'string' &&
    'type' in value &&
    ['user', 'service', 'api_key'].includes((value as Subject).type)
  );
}
