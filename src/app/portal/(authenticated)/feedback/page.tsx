import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { checkRateLimit, RateLimitError } from "@/lib/rate-limit";
import { feedbackInput, recordFeedback } from "@/modules/growth/feedback";
import { PortalUnauthenticatedError, requireActivePortalSession } from "@/modules/portal/auth";

const route = "/portal/feedback";
const style = "h-9 rounded-md border bg-background px-2 text-sm";

async function submit(form: FormData) {
  "use server";
  const session = await requireActivePortalSession().catch((error) => {
    if (error instanceof PortalUnauthenticatedError) redirect("/portal/login");
    throw error;
  });
  const rating = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" && /^\d{1,2}$/.test(value) ? Number(value) : NaN;
  };
  const data = feedbackInput.safeParse({
    requestKey: form.get("requestKey"), recommendation: rating("recommendation"), satisfaction: rating("satisfaction"), comment: form.get("comment"),
  });
  if (!data.success) redirect(`${route}?result=invalid`);
  try {
    await checkRateLimit(`growth-feedback:${session.organisationId}:${session.portalUserId}`, 5, 3600, true);
  } catch (error) {
    redirect(`${route}?result=${error instanceof RateLimitError ? "limited" : "unavailable"}`);
  }
  await recordFeedback(session, data.data);
  redirect(`${route}?result=received`);
}

export default async function PortalFeedback({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const { result } = await searchParams;
  return <Card>
    <CardHeader><CardTitle>Share feedback</CardTitle></CardHeader>
    <CardContent>
      {result === "received" ? <p role="status">Your feedback was received.</p> : <form action={submit} className="space-y-4">
        {result && <p role="alert" className="text-sm text-destructive">{result === "limited" ? "Please try again later."
          : result === "unavailable" ? "Feedback is temporarily unavailable." : "Select both ratings and check the comment length."}</p>}
        <input type="hidden" name="requestKey" value={randomUUID()} />
        <div className="grid gap-1">
          <Label htmlFor="feedback-recommendation">How likely are you to recommend us? (0–10)</Label>
          <select id="feedback-recommendation" name="recommendation" className={style} required defaultValue="">
            <option value="">Select a rating</option>
            {Array.from({ length: 11 }, (_, score) => <option key={score} value={score}>{score}</option>)}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="feedback-satisfaction">How satisfied are you? (1–5)</Label>
          <select id="feedback-satisfaction" name="satisfaction" className={style} required defaultValue="">
            <option value="">Select a rating</option>
            {[1, 2, 3, 4, 5].map((score) => <option key={score} value={score}>{score}</option>)}
          </select>
        </div>
        <Label className="grid gap-1">Comment (optional)
          <textarea name="comment" rows={5} maxLength={2000} className="rounded-md border bg-background p-2 text-sm" />
        </Label>
        <p className="text-sm text-muted-foreground">Your ratings and comments are shared with the team serving your account.</p>
        <Button type="submit">Send feedback</Button>
      </form>}
    </CardContent>
  </Card>;
}
