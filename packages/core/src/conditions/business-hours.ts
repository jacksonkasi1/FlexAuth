/**
 * Business Hours Condition
 * Only allows action during specified business hours
 */

import type { ConditionHandler, ConditionResult } from "@/types/condition";
import { conditionPassed, conditionFailed } from "@/types/condition";

/**
 * Parameters for business_hours condition
 */
export interface BusinessHoursParams {
  /** Start hour (0-23, default: 9 for 9:00 AM) */
  start?: number;

  /** End hour (0-23, default: 18 for 6:00 PM) */
  end?: number;

  /** Timezone offset in hours (default: 0 for UTC) */
  timezoneOffset?: number;

  /** Days of the week (0=Sunday, 6=Saturday). Default: [1,2,3,4,5] (Mon-Fri) */
  daysOfWeek?: number[];
}

/**
 * Context for business_hours condition (optional)
 */
export interface BusinessHoursContext {
  /** Override current time for testing purposes */
  currentTime?: Date;
}

/**
 * Default business hours parameters
 */
export const DEFAULT_BUSINESS_HOURS: Required<BusinessHoursParams> = {
  start: 9, // 9:00 AM
  end: 18, // 6:00 PM
  timezoneOffset: 0, // UTC
  daysOfWeek: [1, 2, 3, 4, 5], // Monday to Friday
};

/**
 * Business hours condition handler
 * Checks if the current time is within business hours
 *
 * @example
 * // Using default business hours (9 AM - 6 PM, Mon-Fri):
 * const allowed = await flexAuth.can(userId, 'access', 'system');
 *
 * @example
 * // Custom business hours in permission config:
 * flexAuth.admin.setRolePermission(roleId, 'system', 'access', {
 *   isAllowed: true,
 *   conditions: [{
 *     conditionKey: 'business_hours',
 *     params: { start: 8, end: 20, daysOfWeek: [1,2,3,4,5,6] }
 *   }]
 * });
 */
export const businessHoursHandler: ConditionHandler = (
  context: Record<string, unknown>,
  params?: Record<string, unknown>,
): ConditionResult => {
  const typedContext = context as BusinessHoursContext;
  const typedParams = params as BusinessHoursParams | undefined;

  // Get current time (or use override for testing)
  const now = typedContext.currentTime ?? new Date();

  // Get parameters with defaults
  const start = typedParams?.start ?? DEFAULT_BUSINESS_HOURS.start;
  const end = typedParams?.end ?? DEFAULT_BUSINESS_HOURS.end;
  const timezoneOffset =
    typedParams?.timezoneOffset ?? DEFAULT_BUSINESS_HOURS.timezoneOffset;
  const daysOfWeek =
    typedParams?.daysOfWeek ?? DEFAULT_BUSINESS_HOURS.daysOfWeek;

  // Apply timezone offset
  const adjustedTime = new Date(
    now.getTime() + timezoneOffset * 60 * 60 * 1000,
  );

  const currentHour = adjustedTime.getUTCHours();
  const currentDay = adjustedTime.getUTCDay();

  // Check if current day is allowed
  if (!daysOfWeek.includes(currentDay)) {
    const dayNames = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    const allowedDays = daysOfWeek.map((d) => dayNames[d]).join(", ");
    return conditionFailed(`This action is only available on: ${allowedDays}.`);
  }

  // Check if current hour is within business hours
  if (currentHour >= start && currentHour < end) {
    return conditionPassed();
  }

  // Format hours for display
  const formatHour = (hour: number): string => {
    const h = hour % 12 || 12;
    const ampm = hour < 12 ? "AM" : "PM";
    return `${h}:00 ${ampm}`;
  };

  return conditionFailed(
    `This action is only available during business hours (${formatHour(start)} - ${formatHour(end)}).`,
  );
};

/**
 * Business hours condition definition
 * Ready to use with flexAuth.defineCondition()
 */
export const businessHoursCondition = {
  key: "business_hours",
  displayName: "Business Hours Only",
  description: "Only allows action during specified business hours",
  handler: businessHoursHandler,
  paramsSchema: {
    type: "object",
    properties: {
      start: {
        type: "number",
        minimum: 0,
        maximum: 23,
        description: "Start hour (0-23)",
      },
      end: {
        type: "number",
        minimum: 0,
        maximum: 23,
        description: "End hour (0-23)",
      },
      timezoneOffset: {
        type: "number",
        description: "Timezone offset in hours from UTC",
      },
      daysOfWeek: {
        type: "array",
        items: { type: "number", minimum: 0, maximum: 6 },
        description: "Allowed days (0=Sunday, 6=Saturday)",
      },
    },
  },
} as const;

/**
 * Helper to check if current time is within business hours
 * Useful for UI to show/hide elements (synchronous check)
 */
export function isWithinBusinessHours(
  params?: BusinessHoursParams,
  currentTime?: Date,
): boolean {
  // businessHoursHandler is synchronous, so we can safely access .passed
  const result = businessHoursHandler(
    { currentTime },
    params as Record<string, unknown>,
  ) as { passed: boolean; reason?: string };
  return result.passed;
}
