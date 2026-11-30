"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Profile = Record<"name" | "phone" | "jobTitle" | "language" | "timezone", string | null> & { email: string };

const fields = [
  { key: "name", label: "Display name", maxLength: 120, required: true, autoComplete: "name" },
  { key: "phone", label: "Phone", maxLength: 32, autoComplete: "tel", type: "tel" },
  { key: "jobTitle", label: "Job title", maxLength: 120, autoComplete: "organization-title" },
  { key: "language", label: "Preferred language", maxLength: 35, placeholder: "en-GB" },
  { key: "timezone", label: "Preferred timezone", maxLength: 100, placeholder: "Europe/London" },
] as const;

export function PersonalProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean }>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setFeedback(undefined);
    try {
      const response = await fetch("/api/v1/account/profile", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
      });
      const body = await response.json();
      if (!response.ok) {
        setFeedback({ message: body.issues?.join(" ") || body.error || "Could not save your profile.", error: true });
        return;
      }
      setFeedback({ message: "Profile saved.", error: false });
      router.refresh();
    } catch {
      setFeedback({ message: "Could not save your profile.", error: true });
    } finally {
      setPending(false);
    }
  }

  return <Card>
    <CardHeader><CardTitle>Personal profile</CardTitle></CardHeader>
    <CardContent>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="profile-email">Sign-in email</Label>
          <Input id="profile-email" value={profile.email} readOnly />
        </div>
        {fields.map(({ key, label, ...props }) => <div key={key} className="space-y-2">
          <Label htmlFor={`profile-${key}`}>{label}</Label>
          <Input id={`profile-${key}`} name={key} defaultValue={profile[key] ?? ""} {...props} />
        </div>)}
        <div className="space-y-2 sm:col-span-2">
          <Button disabled={pending}>Save profile</Button>
          {feedback && <p role={feedback.error ? "alert" : "status"} className="text-sm">{feedback.message}</p>}
        </div>
      </form>
    </CardContent>
  </Card>;
}
