"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { getSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProductSignature } from "@/components/product-brand";

function AcceptInviteForm() {
  const [token, setToken] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    let live = true;
    const refresh = () => { void getSession().then((session) => {
      if (live) {
        setToken(new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
        setSignedIn(!!session?.user);
      }
    }).catch(() => {
      if (live) setError("Could not check your session. Reload this page to continue.");
    }); };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { live = false; window.removeEventListener("focus", refresh); };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/v1/auth/accept-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name: form.get("name") || undefined, password: form.get("password") || undefined }),
      });
      if (!response.ok) {
        const body = await response.json();
        setError(body.issues?.[0] ?? body.error ?? "The invitation could not be accepted.");
        return;
      }
      window.location.assign(signedIn ? "/dashboard" : "/login");
    } catch {
      setError("The invitation could not be accepted. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (signedIn === null || token === null) return <p role="status">{error || "Checking your session…"}</p>;
  if (!/^[a-f0-9]{64}$/.test(token)) return <p className="text-sm text-destructive">This link is invalid. Ask your administrator for a new invitation.</p>;
  return <form onSubmit={onSubmit} className="grid gap-4">
    {!signedIn && <>
      <p className="text-sm">Already have an account? <a href="/login" target="_blank" rel="noopener noreferrer" className="underline">Sign in in a new tab</a>, then return here.</p>
      <Label className="grid gap-1">Your name<Input name="name" maxLength={120} autoComplete="name" /></Label>
      <Label className="grid gap-1">New account password<Input name="password" type="password" minLength={8} maxLength={72} required autoComplete="new-password" /></Label>
    </>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={submitting}>{submitting ? "Joining…" : "Accept invitation"}</Button>
  </form>;
}

export default function AcceptInvitePage() {
  return <div className="flex min-h-screen items-center justify-center bg-background px-4">
    <Card className="w-full max-w-md">
      <CardHeader>
        <ProductSignature />
        <CardTitle>Join your organisation</CardTitle>
        <CardDescription>Use the invitation sent to your email address.</CardDescription>
      </CardHeader>
      <CardContent><Suspense><AcceptInviteForm /></Suspense></CardContent>
    </Card>
  </div>;
}
