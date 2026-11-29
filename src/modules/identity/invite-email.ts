import { createHash } from "node:crypto";
import { z } from "zod";
import { env } from "@/lib/env";
import { resendMailbox } from "@/modules/inbox/email-gateway";

export function identityEmailSender() {
  const key = process.env.IDENTITY_RESEND_API_KEY?.trim();
  const from = z.email().safeParse(process.env.IDENTITY_EMAIL_FROM?.trim()).data;
  if (!key || !from) return null;
  return (to: string, subject: string, body: string, token: string) => resendMailbox(key).send({
    from, to, subject, body, requestKey: createHash("sha256").update(token).digest("hex"),
  });
}

export function staffInviteSender() {
  const send = identityEmailSender();
  if (!send) return null;
  return async (to: string, token: string) => {
    const url = new URL("/accept-invite", env.APP_URL);
    url.hash = new URLSearchParams({ token }).toString();
    await send(to, "Your workspace invitation",
      `Open this invitation within 24 hours:\n\n${url.href}\n\nIf you already have an account, sign in with it before accepting.`, token);
  };
}
