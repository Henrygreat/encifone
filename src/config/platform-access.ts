export function isIntegrationOperator(userId: string) {
  return (process.env.PLATFORM_INTEGRATION_ADMIN_USER_IDS ?? "").split(",").some((id) => id.trim() === userId);
}
