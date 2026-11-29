import { z } from "zod";

export const identityProviders = [
  { id: "google", label: "Google", clientId: "GOOGLE_CLIENT_ID", clientSecret: "GOOGLE_CLIENT_SECRET", enabled: "GOOGLE_IDENTITY_ENABLED" },
  { id: "azure-ad", label: "Microsoft", clientId: "MICROSOFT_IDENTITY_CLIENT_ID", clientSecret: "MICROSOFT_IDENTITY_CLIENT_SECRET", enabled: "MICROSOFT_IDENTITY_ENABLED" },
  { id: "github", label: "GitHub", clientId: "GITHUB_IDENTITY_CLIENT_ID", clientSecret: "GITHUB_IDENTITY_CLIENT_SECRET", enabled: "GITHUB_IDENTITY_ENABLED" },
] as const;

export function isIdentityProviderEnabled(id: string) {
  const provider = identityProviders.find((entry) => entry.id === id);
  if (!provider || !process.env[provider.clientId]?.trim() || !process.env[provider.clientSecret]?.trim()) return false;
  if (provider.id === "google") return process.env[provider.enabled] !== "false";
  return process.env[provider.enabled] === "true" &&
    (provider.id !== "azure-ad" || z.uuid().safeParse(process.env.MICROSOFT_IDENTITY_TENANT_ID).success);
}
