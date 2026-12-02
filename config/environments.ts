/**
 * Environment Configuration
 * Supports multiple environments (lower/staging, upper/production, etc.)
 *
 * Collection and area defaults can be overridden locally without code
 * changes via environment variables (typically set in `.env.local`):
 *   LOWER_COLLECTION, LOWER_AREA, UPPER_COLLECTION, UPPER_AREA
 *   TEST_COLLECTION, TEST_AREA  (override the active env, takes precedence)
 */

export type Environment = "lower" | "upper";

export interface EnvironmentConfig {
  url: string;
  loginUrl: string;
  tenant: string;
  collection: string;
  area: string;
}

export const environments: Record<Environment, EnvironmentConfig> = {
  lower: {
    url: "https://cc.gbiqa-lo.groupbycloud.com",
    loginUrl: "https://cc.gbiqa-lo.groupbycloud.com/login",
    tenant: "gbiqa",
    collection: "productsClothing",
    area: "marcinautomation",
  },
  upper: {
    url: "https://cc.gbiqa.groupbycloud.com",
    loginUrl: "https://cc.gbiqa.groupbycloud.com/login",
    tenant: "gbiqa",
    collection: "productsClothing",
    area: "marcinautomation",
  },
};

export function getEnvironment(): Environment {
  const env = process.env.TEST_ENV as Environment;

  if (!env || !environments[env]) {
    console.log('ℹ️ TEST_ENV not set or invalid, defaulting to "lower"');
    return "lower";
  }

  return env;
}

export function getEnvironmentConfig(): EnvironmentConfig {
  const env = getEnvironment();
  const base = environments[env];

  // Per-env overrides (e.g. LOWER_COLLECTION, UPPER_AREA), then global
  // overrides (TEST_COLLECTION, TEST_AREA) which apply to the active env.
  const envPrefix = env.toUpperCase();
  const collection =
    process.env.TEST_COLLECTION ||
    process.env[`${envPrefix}_COLLECTION`] ||
    base.collection;
  const area =
    process.env.TEST_AREA || process.env[`${envPrefix}_AREA`] || base.area;

  const resolved: EnvironmentConfig = { ...base, collection, area };

  console.log(`🌍 Using environment: ${env.toUpperCase()}`);
  console.log(`📍 Base URL: ${resolved.url}`);
  console.log(`📦 Collection: ${resolved.collection}`);
  console.log(`📁 Area: ${resolved.area}`);

  return resolved;
}

/** Returns just the collection + area for the active environment.
 *  Use this in tests to avoid hardcoding collection/area names. */
export function getTestTarget(): { collection: string; area: string } {
  const { collection, area } = getEnvironmentConfig();
  return { collection, area };
}
