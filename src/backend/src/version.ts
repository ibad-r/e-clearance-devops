/**
 * Single source of truth for the live application version displayed on
 * GET /health and the UI footer for the DevOps CI/CD live verification test.
 */
export const DEFAULT_APP_VERSION = "v1.0.1";

export function getAppVersion(): string {
  const fromEnv = process.env.APP_VERSION?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : DEFAULT_APP_VERSION;
}

export function getAppVersionLabel(): string {
  return `App Version: ${getAppVersion()}`;
}
