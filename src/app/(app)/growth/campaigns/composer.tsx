"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Message = { subject: string; previewText: string; body: string };

export function CampaignComposer({ initial, editable }: { initial: Message; editable: boolean }) {
  const [message, setMessage] = useState(initial);
  const [mobile, setMobile] = useState(false);
  const preview = (text: string) => text.replaceAll("{{first_name}}", "Alex");
  return <div className="grid min-w-0 gap-4 lg:grid-cols-2">
    {editable && <div className="grid gap-3">
      <Label className="grid gap-1">Subject<Input name="subject" value={message.subject} required maxLength={150}
        onChange={(event) => setMessage({ ...message, subject: event.target.value })} /></Label>
      <Label className="grid gap-1">Preview text<Input name="previewText" value={message.previewText} maxLength={150}
        onChange={(event) => setMessage({ ...message, previewText: event.target.value })} /></Label>
      <Label className="grid gap-1">Email body
        <textarea name="body" value={message.body} required maxLength={10000} rows={7} className="min-w-0 rounded-md border bg-background p-2 text-sm"
          onChange={(event) => setMessage({ ...message, body: event.target.value })} />
      </Label>
      <p className="text-sm text-muted-foreground">Use {"{{first_name}}"} for a sample name in the preview.</p>
    </div>}
    <section aria-label="Email preview" className="min-w-0 space-y-3 rounded-lg border bg-muted/30 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Email preview</h2>
        <div className="flex gap-2">
          <Button size="sm" type="button" variant="outline" aria-pressed={!mobile} onClick={() => setMobile(false)}>Desktop</Button>
          <Button size="sm" type="button" variant="outline" aria-pressed={mobile} onClick={() => setMobile(true)}>Mobile</Button>
        </div>
      </div>
      <article className={`mx-auto space-y-2 rounded-md border bg-card p-3 [overflow-wrap:anywhere] ${mobile ? "max-w-[320px]" : "max-w-full"}`}>
        <p className="font-semibold">{preview(message.subject) || "Subject preview"}</p>
        {message.previewText && <p className="text-sm text-muted-foreground">{preview(message.previewText)}</p>}
        {message.body && <p className="whitespace-pre-wrap border-t pt-2 text-sm">{preview(message.body)}</p>}
      </article>
    </section>
  </div>;
}
