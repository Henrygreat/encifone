"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ChangeMethod({ provider, id, label }: { provider?: string; id?: string; label: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = new FormData(form).get("password");
    setPending(true);
    setError("");
    try {
      const result = await fetch("/api/v1/account/sign-in-methods", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(provider ? { action: "link", provider, password } : { action: "unlink", id, password }),
      });
      if (!result.ok) {
        setError(result.status === 429 ? "Too many attempts. Try again in a few minutes." : "Unable to verify or change this method.");
        return;
      }
      form.reset();
      if (provider) await signIn(provider, { callbackUrl: "/account/security" });
      else router.refresh();
    } catch {
      setError("Sign-in methods are temporarily unavailable.");
    } finally {
      setPending(false);
    }
  }
  return <form onSubmit={submit} className="grid gap-2">
    <Label className="grid gap-1">Current password<Input name="password" type="password" autoComplete="current-password" required /></Label>
    <Button type="submit" variant="outline" disabled={pending}>{label}</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </form>;
}
