import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NotFoundError } from "@/lib/api-errors";
import { checkRateLimit, RateLimitError } from "@/lib/rate-limit";
import { enquiry, getPublishedForm, recordEnquiry, utmField } from "@/modules/growth/forms";

const tracking = ["utm_source", "utm_medium", "utm_campaign"] as const;

async function submit(key: string, form: FormData) {
  "use server";
  const href = `/capture/${z.uuid().parse(key)}`;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) || "unknown";
  try {
    await checkRateLimit(`growth-form:ip:${ip}`, 20, 300, true);
    await checkRateLimit(`growth-form:form:${key}`, 150, 300, true);
  } catch (error) {
    redirect(`${href}?result=${error instanceof RateLimitError ? "limited" : "unavailable"}`);
  }
  if (form.get("websiteUrl")) redirect(`${href}?result=received`);
  const [utmSource, utmMedium, utmCampaign] = tracking.map((name) => utmField.parse(form.get(name)));
  const data = enquiry.safeParse({
    requestKey: form.get("requestKey"), firstName: form.get("firstName"), lastName: form.get("lastName"),
    email: form.get("email"), company: form.get("company") ?? "", phone: form.get("phone") ?? "", message: form.get("message"),
    referralCode: z.uuid().safeParse(form.get("referralCode")).data,
    utmSource, utmMedium, utmCampaign,
  });
  if (!data.success) {
    const code = z.uuid().safeParse(form.get("referralCode")).data;
    const retry = new URLSearchParams({ result: "invalid" });
    if (code) retry.set("ref", code);
    for (const name of tracking) {
      const value = utmField.parse(form.get(name));
      if (value) retry.set(name, value);
    }
    redirect(`${href}?${retry}`);
  }
  try {
    await recordEnquiry(key, data.data);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  redirect(`${href}?result=received`);
}

export default async function Capture({ params, searchParams }: {
  params: Promise<{ key: string }>; searchParams: Promise<{ result?: string; ref?: string } & Partial<Record<(typeof tracking)[number], string>>>;
}) {
  const key = z.uuid().safeParse((await params).key).data;
  if (!key) notFound();
  const form = await getPublishedForm(key);
  if (!form) notFound();
  const query = await searchParams;
  const { result, ref } = query;
  const referral = z.uuid().safeParse(ref).data;
  const messages = { limited: "Too many attempts. Try again in a few minutes.", unavailable: "This form is temporarily unavailable.", invalid: "Check the required fields and try again." } as const;
  const error = result === "limited" || result === "unavailable" || result === "invalid" ? messages[result] : null;
  return <main className="mx-auto w-full max-w-xl p-4">
    <Card>
      <CardHeader><CardTitle className="break-words">{form.title}</CardTitle><p className="break-words text-sm text-muted-foreground">{form.description}</p></CardHeader>
      <CardContent>
        {result === "received" ? <p role="status">Your enquiry was received.</p> : <form action={submit.bind(null, key)} className="space-y-3">
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <input type="hidden" name="requestKey" value={randomUUID()} />
          {referral && <input type="hidden" name="referralCode" value={referral} />}
          {tracking.flatMap((name) => {
            const value = utmField.parse(query[name]);
            return value ? [<input key={name} type="hidden" name={name} value={value} />] : [];
          })}
          <div hidden><Label>Leave this field blank<Input name="websiteUrl" autoComplete="off" tabIndex={-1} /></Label></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Label className="grid gap-1">First name<Input name="firstName" autoComplete="given-name" required maxLength={120} /></Label>
            <Label className="grid gap-1">Last name<Input name="lastName" autoComplete="family-name" maxLength={120} /></Label>
          </div>
          <Label className="grid gap-1">Email<Input name="email" type="email" autoComplete="email" required maxLength={254} /></Label>
          {form.collectCompany && <Label className="grid gap-1">Company<Input name="company" autoComplete="organization" maxLength={200} /></Label>}
          {form.collectPhone && <Label className="grid gap-1">Phone<Input name="phone" type="tel" autoComplete="tel" maxLength={40} /></Label>}
          <Label className="grid gap-1">Message<textarea name="message" required maxLength={3000} rows={4} className="rounded-md border bg-background p-2" /></Label>
          <p className="text-sm text-muted-foreground">Your details will be shared with the team receiving this enquiry.</p>
          <Button type="submit">Submit enquiry</Button>
        </form>}
      </CardContent>
    </Card>
  </main>;
}
