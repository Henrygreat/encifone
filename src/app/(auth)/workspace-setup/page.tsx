import { redirect } from "next/navigation";
import { getServerAuthSession } from "@/lib/auth";
import { listUserMemberships } from "@/core/tenancy";
import { createOrganisationForExistingUser } from "@/modules/identity/service";
import { createOrganisationSchema } from "@/modules/identity/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

async function create(form: FormData) {
  "use server";
  const session = await getServerAuthSession();
  if (!session?.user?.id) redirect("/login");
  if ((await listUserMemberships(session.user.id)).length) redirect("/dashboard");
  const input = createOrganisationSchema.safeParse({ name: form.get("name") });
  if (!input.success) redirect("/workspace-setup?error=invalid");
  await createOrganisationForExistingUser(session.user.id, input.data.name);
  redirect("/dashboard");
}

export default async function WorkspaceSetup({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) redirect("/login");
  if ((await listUserMemberships(session.user.id)).length) redirect("/dashboard");
  const { error } = await searchParams;
  return <div className="flex min-h-screen items-center justify-center p-4">
    <Card className="w-full max-w-md">
      <CardHeader><CardTitle>Create your organisation</CardTitle></CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">If you were invited to an existing organisation, use the invitation link you received.</p>
        <form action={create} className="grid gap-3">
          <Label className="grid gap-1">Organisation name<Input name="name" required maxLength={100} /></Label>
          {error && <p role="alert" className="text-sm text-destructive">Enter a valid organisation name.</p>}
          <Button type="submit">Create organisation</Button>
        </form>
      </CardContent>
    </Card>
  </div>;
}
