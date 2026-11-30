import { redirect } from "next/navigation";
import Link from "next/link";
import { getServerAuthSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { identityProviders, isIdentityProviderEnabled } from "@/config/identity-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangeMethod } from "./methods";
import { PersonalProfileForm } from "./profile-form";
import { personalProfileSelect } from "@/modules/identity/profile";

export default async function AccountSecurity() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) redirect("/login");
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { ...personalProfileSelect, passwordHash: true, accounts: { where: { type: "oauth" }, select: { provider: true, id: true } } },
  });
  if (!account) redirect("/login");
  const { passwordHash, accounts, ...profile } = account;
  return <div className="space-y-5 p-4 sm:p-6">
    <PageHeader title="Connected sign-in methods" description="Manage the identities you use to sign into your Kora account." />
    <PersonalProfileForm profile={profile} />
    <Link href="/account-recovery?mode=verify" className="text-sm underline">Verify your staff email</Link>
    <p className="text-sm text-muted-foreground">{passwordHash ? "Password sign-in is available. Confirm your password before changing another sign-in method." : "Your account uses provider sign-in. Changes currently require a password-backed account."}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {identityProviders.map((provider) => {
        const linked = accounts.filter((row) => row.provider === provider.id);
        const enabled = isIdentityProviderEnabled(provider.id);
        return <Card key={provider.id}>
          <CardHeader><CardTitle>{provider.label}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">{linked.length ? `${linked.length} linked` : enabled ? "Available to link" : "Not configured"}</p>
            {!!passwordHash && enabled && !linked.length && <ChangeMethod provider={provider.id} label={`Link ${provider.label}`} />}
            {!!passwordHash && linked.map((row, index) => <ChangeMethod key={row.id} id={row.id} label={`Unlink ${provider.label}${linked.length > 1 ? ` ${index + 1}` : ""}`} />)}
          </CardContent>
        </Card>;
      })}
    </div>
  </div>;
}
