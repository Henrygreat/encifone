import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { ValidationError } from "@/lib/api-errors";
import { writeAuditLog } from "@/core/audit";
import { identityEmailSender } from "./invite-email";

const digest = (token: string) => createHash("sha256").update(token).digest("hex");
type Purpose = "reset" | "verify";
const prefix = (purpose: Purpose) => `kora-staff:${purpose}:`;

export async function requestStaffRecovery(purpose: Purpose, value: string) {
  const send = identityEmailSender();
  if (!send) return;
  const user = await prisma.user.findUnique({
    where: purpose === "reset" ? { email: value } : { id: value },
    select: { id: true, email: true, passwordHash: true, emailVerified: true },
  });
  if (!user?.passwordHash || (purpose === "reset" ? !user.emailVerified : user.emailVerified)) return;
  const token = randomBytes(32).toString("hex");
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const identifier = prefix(purpose) + user.id;
    // Keep existing unexpired links usable so repeated unsolicited requests
    // cannot invalidate a legitimate recovery email.
    await tx.verificationToken.deleteMany({ where: { identifier, expires: { lte: new Date() } } });
    if (await tx.verificationToken.count({ where: { identifier } }) >= 3) return;
    await tx.verificationToken.create({ data: { identifier, token: digest(token), expires: new Date(Date.now() + 30 * 60_000) } });
  });
  if (!await prisma.verificationToken.findUnique({ where: { token: digest(token) }, select: { token: true } })) return;
  const url = new URL("/account-recovery", env.APP_URL);
  url.searchParams.set("mode", purpose);
  url.hash = new URLSearchParams({ token }).toString();
  try {
    await send(user.email, purpose === "reset" ? "Reset your staff password" : "Verify your staff email",
      `Open this link within 30 minutes:\n\n${url.href}`, token);
  } catch {
    console.warn("[security]", { event: "staff_recovery_delivery_unconfirmed", purpose });
  }
}

export async function completeStaffRecovery(purpose: Purpose, token: string, options: { userId?: string; password?: string }) {
  const invalid = () => new ValidationError(["The link is invalid, expired, or already used."]);
  if (!/^[a-f0-9]{64}$/.test(token)) throw invalid();
  const hash = digest(token);
  const pending = await prisma.verificationToken.findUnique({ where: { token: hash } });
  if (!pending?.identifier.startsWith(prefix(purpose)) || pending.expires <= new Date()) throw invalid();
  const id = pending.identifier.slice(prefix(purpose).length);
  if (purpose === "verify" && options.userId !== id) throw invalid();
  if (purpose === "reset" && (!options.password || options.password.length < 8 || Buffer.byteLength(options.password) > 72)) throw invalid();
  const passwordHash = purpose === "reset" ? await bcrypt.hash(options.password!, 12) : undefined;
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
    const claimed = await tx.verificationToken.deleteMany({ where: { identifier: pending.identifier, token: hash, expires: { gt: new Date() } } });
    if (!claimed.count) throw invalid();
    await tx.verificationToken.deleteMany({ where: { identifier: pending.identifier } });
    const changed = await tx.user.updateMany({
      where: { id, passwordHash: { not: null }, ...(purpose === "reset" ? { emailVerified: { not: null } } : {}) },
      data: passwordHash ? { passwordHash, sessionVersion: { increment: 1 } } : { emailVerified: new Date() },
    });
    if (!changed.count) throw invalid();
    await writeAuditLog({ organisationId: null, actorUserId: id, action: purpose === "reset" ? "identity.password_reset" : "identity.email_verified",
      resourceType: "User", resourceId: id }, tx);
  });
}

export async function currentStaffSession(userId: string, version: unknown) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
  return user !== null && user.sessionVersion === (version ?? 0);
}
