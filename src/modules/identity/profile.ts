import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/core/audit";

const timezone = z.string().trim().max(100).refine((value) => {
  if (!value) return true;
  if (!/^[a-z][a-z0-9_+/-]*$/i.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, "Use a timezone such as Europe/London.");

export const personalProfileSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(32).regex(/^(?:\+?[0-9][0-9 ().-]*)?$/),
  jobTitle: z.string().trim().max(120),
  language: z.string().trim().max(35).refine((value) => {
    if (!value) return true;
    try {
      return Intl.getCanonicalLocales(value).length === 1;
    } catch {
      return false;
    }
  }, "Use a language code such as en-GB."),
  timezone,
});

export const personalProfileSelect = {
  name: true, email: true, phone: true, jobTitle: true, language: true, timezone: true,
} as const;

export function savePersonalProfile(userId: string, input: z.infer<typeof personalProfileSchema>) {
  return prisma.$transaction(async (tx) => {
    const profile = await tx.user.update({
      where: { id: userId },
      data: {
        name: input.name,
        phone: input.phone || null,
        jobTitle: input.jobTitle || null,
        language: input.language ? Intl.getCanonicalLocales(input.language)[0] : null,
        timezone: input.timezone || null,
      },
      select: personalProfileSelect,
    });
    await writeAuditLog({
      organisationId: null, actorUserId: userId, action: "identity.profile_updated", resourceType: "User", resourceId: userId,
    }, tx);
    return profile;
  });
}
