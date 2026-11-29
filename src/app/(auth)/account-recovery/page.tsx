"use client";

import { Suspense, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function RecoveryForm() {
  const query = useSearchParams();
  const fragment = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  const token = new URLSearchParams(fragment.slice(1)).get("token");
  const verifying = query.get("mode") === "verify";
  const action = verifying ? (token ? "verify" : "request-verification") : (token ? "reset" : "request-reset");
  const [result, setResult] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setResult("");
    try {
      const response = await fetch("/api/v1/auth/recovery", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, token, email: form.get("email"), password: form.get("password") }),
      });
      if (!response.ok) {
        const body = await response.json();
        setResult(body.issues?.[0] ?? body.error ?? "The request could not be processed.");
        return;
      }
      setDone(true);
      setResult(token ? (verifying ? "Email verified." : "Password changed. Sign in again.") : "If your account is eligible, you will receive an email shortly.");
      if (token) window.history.replaceState(null, "", "/account-recovery");
    } catch {
      setResult("The request could not be processed.");
    } finally {
      setPending(false);
    }
  }
  return <Card className="w-full max-w-md">
    <CardHeader><CardTitle>{verifying ? "Verify your staff email" : "Staff account recovery"}</CardTitle></CardHeader>
    <CardContent className="grid gap-4">
      {!done && <form onSubmit={submit} className="grid gap-3">
        {action === "request-reset" && <Label className="grid gap-1">Email<Input name="email" type="email" autoComplete="email" required /></Label>}
        {action === "reset" && <Label className="grid gap-1">New password<Input type="password" name="password" minLength={8} maxLength={72} autoComplete="new-password" required /></Label>}
        {verifying && <p className="text-sm text-muted-foreground">Use the same signed-in account to request and confirm verification.</p>}
        <Button type="submit" disabled={pending}>{token ? "Confirm" : "Send email"}</Button>
      </form>}
      {result && <p role="status" className="text-sm">{result}</p>}
      <Link className="text-sm underline" href="/login">Return to sign-in</Link>
    </CardContent>
  </Card>;
}

export default function RecoveryPage() {
  return <div className="flex min-h-screen items-center justify-center bg-background p-4"><Suspense><RecoveryForm /></Suspense></div>;
}
