import { notFound } from "next/navigation";
import { getServerAuthSession } from "@/lib/auth";
import { identityProviders, isIdentityProviderEnabled } from "@/config/identity-providers";
import { isIntegrationOperator } from "@/config/platform-access";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyField } from "../../communications/copy-field";
import { env } from "@/lib/env";
import { facebookCallbackPath, facebookSettings } from "@/modules/growth/facebook-pages";

export default async function PlatformIntegrations() {
  const session = await getServerAuthSession();
  if (!session?.user?.id || !isIntegrationOperator(session.user.id)) notFound();
  const base = process.env.NEXTAUTH_URL!;
  return <div className="space-y-5 p-4 sm:p-6">
    <PageHeader title="Platform integration administration" description="Review sign-in configuration supplied through deployment secrets." />
    <div className="grid gap-3 sm:grid-cols-2">
      {identityProviders.map((provider) => <Card key={provider.id}>
        <CardHeader><CardTitle>{provider.label} identity</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>{isIdentityProviderEnabled(provider.id) ? "Enabled" : "Disabled or not configured"}</p>
          <dl className="grid gap-1">
            <dt>{provider.clientId}</dt><dd>{process.env[provider.clientId]?.trim() ? "Configured" : "Missing"}</dd>
            <dt>{provider.clientSecret}</dt><dd>{process.env[provider.clientSecret]?.trim() ? "Configured" : "Missing"}</dd>
          </dl>
          <CopyField label="OAuth redirect URL" value={new URL(`/api/auth/callback/${provider.id}`, base).href} />
          <p className="text-muted-foreground">Scopes: {provider.id === "github" ? "read:user" : "openid, email, profile"}</p>
        </CardContent>
      </Card>)}
      <Card>
        <CardHeader><CardTitle>Facebook Pages service authorisation</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>{facebookSettings() ? "Enabled" : "Disabled or not configured"}</p>
          <CopyField label="OAuth redirect URL" value={new URL(facebookCallbackPath, env.APP_URL).href} />
          <p className="text-muted-foreground">Configure app credentials, an API version and approved Page permissions in deployment settings.</p>
        </CardContent>
      </Card>
    </div>
  </div>;
}
