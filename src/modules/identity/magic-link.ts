import { createHash } from "node:crypto";
import type { EmailConfig } from "next-auth/providers/email";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { resendMailbox } from "@/modules/inbox/email-gateway";

export async function limitMagicLinkRequest(identifier: string) {
  const identifierHash = createHash("sha256").update(identifier).digest("hex");
  await checkRateLimit(`identity-magic:${identifierHash}`, 3, 600, true);
  await checkRateLimit("identity-magic:requests", 60, 60, true);
}

export function magicLinkProvider(): EmailConfig | undefined {
  const apiKey = process.env.IDENTITY_RESEND_API_KEY?.trim();
  const sender = z.email().safeParse(process.env.IDENTITY_EMAIL_FROM?.trim()).data;
  if (process.env.IDENTITY_MAGIC_LINK_ENABLED !== "true" || !apiKey || !sender) return undefined;
  return {
    id: "email", type: "email", name: "Email", server: {}, options: {},
    from: sender, maxAge: 10 * 60,
    normalizeIdentifier(value) {
      return z.email().max(254).parse(value.trim().toLowerCase());
    },
    async sendVerificationRequest({ identifier, token, url }) {
      const account = await prisma.user.findUnique({ where: { email: identifier }, select: { emailVerified: true } });
      if (!account?.emailVerified) return;
      const requestKey = createHash("sha256").update(token).digest("hex");
      await resendMailbox(apiKey).send({
        from: sender, to: identifier, subject: "Your sign-in link",
        body: `Open this link to sign in within 10 minutes:\n\n${url}\n\nIf you did not request this email, you can ignore it.`,
        requestKey,
      });
    },
  };
}
