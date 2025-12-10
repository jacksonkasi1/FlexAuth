/**
 * IP Whitelist Condition
 * Only allows action from whitelisted IP addresses
 */

import type { ConditionHandler, ConditionResult } from '@/types/condition';
import { conditionPassed, conditionFailed } from '@/types/condition';

/**
 * Parameters for ip_whitelist condition
 */
export interface IpWhitelistParams {
  /** List of allowed IP addresses or CIDR ranges */
  allowedIps?: string[];

  /** Whether to allow all IPs if list is empty (default: true) */
  allowEmptyList?: boolean;
}

/**
 * Context required for ip_whitelist condition
 */
export interface IpWhitelistContext {
  /** The IP address of the requester */
  ipAddress?: string;
}

/**
 * Check if an IP address matches a CIDR range
 */
function ipMatchesCidr(ip: string, cidr: string): boolean {
  // If no slash, it's a single IP - check exact match
  if (!cidr.includes('/')) {
    return ip === cidr;
  }

  const [range, bits] = cidr.split('/');
  const maskBits = parseInt(bits, 10);

  if (isNaN(maskBits) || maskBits < 0 || maskBits > 32) {
    return false;
  }

  // Convert IPs to numeric values
  const ipNum = ipToNumber(ip);
  const rangeNum = ipToNumber(range);

  if (ipNum === null || rangeNum === null) {
    return false;
  }

  // Calculate mask
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;

  // Check if IPs match within the mask
  return (ipNum & mask) === (rangeNum & mask);
}

/**
 * Convert IPv4 address string to number
 */
function ipToNumber(ip: string): number | null {
  const parts = ip.split('.');

  if (parts.length !== 4) {
    return null;
  }

  let result = 0;
  for (const part of parts) {
    const num = parseInt(part, 10);
    if (isNaN(num) || num < 0 || num > 255) {
      return null;
    }
    result = (result << 8) + num;
  }

  return result >>> 0; // Convert to unsigned
}

/**
 * Check if IP is in whitelist
 */
function isIpAllowed(ip: string, allowedIps: string[]): boolean {
  for (const allowed of allowedIps) {
    if (ipMatchesCidr(ip, allowed)) {
      return true;
    }
  }
  return false;
}

/**
 * IP whitelist condition handler
 * Checks if the request comes from an allowed IP address
 *
 * @example
 * // In your route handler, pass the IP in context:
 * const allowed = await flexAuth.can(userId, 'access', 'admin_panel', {
 *   ipAddress: req.ip
 * });
 *
 * @example
 * // Set up IP whitelist in permission config:
 * flexAuth.admin.setRolePermission(roleId, 'admin_panel', 'access', {
 *   isAllowed: true,
 *   conditions: [{
 *     conditionKey: 'ip_whitelist',
 *     params: { allowedIps: ['192.168.1.0/24', '10.0.0.1'] }
 *   }]
 * });
 */
export const ipWhitelistHandler: ConditionHandler = (
  context: Record<string, unknown>,
  params?: Record<string, unknown>
): ConditionResult => {
  const typedContext = context as IpWhitelistContext;
  const typedParams = params as IpWhitelistParams | undefined;

  const { ipAddress } = typedContext;
  const allowedIps = typedParams?.allowedIps ?? [];
  const allowEmptyList = typedParams?.allowEmptyList ?? true;

  // If no IP provided, cannot verify
  if (!ipAddress) {
    return conditionFailed(
      'Cannot verify IP address: IP not provided in context.'
    );
  }

  // If whitelist is empty and we allow empty lists, pass
  if (allowedIps.length === 0) {
    if (allowEmptyList) {
      return conditionPassed();
    }
    return conditionFailed(
      'IP whitelist is empty and allowEmptyList is disabled.'
    );
  }

  // Check if IP is in whitelist
  if (isIpAllowed(ipAddress, allowedIps)) {
    return conditionPassed();
  }

  return conditionFailed('Access denied from your current location.');
};

/**
 * IP whitelist condition definition
 * Ready to use with flexAuth.defineCondition()
 */
export const ipWhitelistCondition = {
  key: 'ip_whitelist',
  displayName: 'IP Whitelist',
  description: 'Only allows action from whitelisted IP addresses',
  handler: ipWhitelistHandler,
  paramsSchema: {
    type: 'object',
    properties: {
      allowedIps: {
        type: 'array',
        items: { type: 'string' },
        description: 'List of allowed IP addresses or CIDR ranges',
      },
      allowEmptyList: {
        type: 'boolean',
        description: 'Whether to allow all IPs if list is empty',
      },
    },
  },
} as const;

/**
 * Helper to validate an IP address format
 */
export function isValidIpAddress(ip: string): boolean {
  return ipToNumber(ip) !== null;
}

/**
 * Helper to validate a CIDR range format
 */
export function isValidCidr(cidr: string): boolean {
  if (!cidr.includes('/')) {
    return isValidIpAddress(cidr);
  }

  const [range, bits] = cidr.split('/');
  const maskBits = parseInt(bits, 10);

  return (
    isValidIpAddress(range) &&
    !isNaN(maskBits) &&
    maskBits >= 0 &&
    maskBits <= 32
  );
}
