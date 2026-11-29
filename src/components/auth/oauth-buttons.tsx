"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getProviders, signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function OAuthButtons({ registration = false }: { registration?: boolean }) {
  const [providers, setProviders] = useState<{ id: string; name: string }[]>([]);
  const [magicLink, setMagicLink] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let cancelled = false;
    void getProviders().then((available) => {
      if (!cancelled) {
        setProviders(Object.values(available ?? {}).filter(({ id, type }) =>
          type === "oauth" && (id === "google" || (!registration && ["azure-ad", "github"].includes(id)))));
        setMagicLink(!registration && available?.email?.type === "email");
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [registration]);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("magicEmail");
    setSending(true);
    try {
      await signIn("email", { email, redirect: false, callbackUrl: "/workspace-setup" });
      setMessage("If this email is eligible, a sign-in link will arrive shortly.");
    } catch {
      setMessage("Sign-in links are temporarily unavailable.");
    } finally {
      setSending(false);
    }
  }
  if (!providers.length && !magicLink) return null;
  return <div className="mt-4 grid gap-2 border-t pt-4">
    {providers.map((provider) => <Button key={provider.id} variant="outline" type="button"
      onClick={() => void signIn(provider.id, { callbackUrl: "/workspace-setup" })}>Continue with {provider.name}</Button>)}
    {magicLink && <form onSubmit={send} className="grid gap-2">
      <Label className="grid gap-1">Email for sign-in link<Input name="magicEmail" type="email" maxLength={254} required /></Label>
      <Button type="submit" variant="outline" disabled={sending}>Send sign-in link</Button>
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
    </form>}
  </div>;
}
