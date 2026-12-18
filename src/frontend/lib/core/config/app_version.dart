/// Single source of truth for the live frontend version displayed in the UI
/// for the DevOps Phase-2 CI/CD Live Verification Protocol.
const String kAppVersion = String.fromEnvironment(
  'APP_VERSION',
  defaultValue: 'v1.0.0',
);

const String kAppVersionLabel = 'App Version: $kAppVersion';
