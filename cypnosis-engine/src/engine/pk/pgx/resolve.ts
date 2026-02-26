/**
 * CYPnosis Engine — PGx v2 Resolver
 *
 * Provides the NEUTRAL_PGX sentinel used as the default when no PGx
 * information is available or has been resolved. When enabled is false
 * the engine treats every pathway as normal (activityMultiplier = 1.0).
 */

import type { IntrinsicActivityModifiers } from './schema';

/**
 * Default PGx modifier: disabled, no per-pathway entries.
 * Using this as the default leaves DDI math unchanged.
 */
export const NEUTRAL_PGX: IntrinsicActivityModifiers = {
  enabled: false,
  enzyme: {},
};
