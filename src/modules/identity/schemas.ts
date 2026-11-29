import { z } from "zod";
import { MembershipRole } from "@prisma/client";

export const registerSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().trim().max(254).email().toLowerCase(),
  password: z.string().min(8).max(72).refine((password) => new TextEncoder().encode(password).length <= 72),
  organisationName: z.string().min(1).max(160),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const inviteMemberSchema = z.object({
  email: z.string().trim().max(254).email().toLowerCase(),
  role: z.nativeEnum(MembershipRole),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const acceptInviteSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  name: z.string().min(1).max(120).optional(),
  password: z.string().min(8).max(72).refine((password) => new TextEncoder().encode(password).length <= 72).optional(),
});
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;

export const switchOrganisationSchema = z.object({
  organisationId: z.string().min(1),
});
export type SwitchOrganisationInput = z.infer<typeof switchOrganisationSchema>;

export const createOrganisationSchema = z.object({
  name: z.string().min(1).max(160),
});
export type CreateOrganisationInput = z.infer<typeof createOrganisationSchema>;

export const updateOrganisationSettingsSchema = z.object({
  companyRegistrationNumber: z.string().trim().max(80).transform((value) => value || null).optional(),
  businessAddress: z.string().trim().max(500).transform((value) => value || null).optional(),
  name: createOrganisationSchema.shape.name.trim().min(1).optional(),
  timezone: z.string().trim().max(100).regex(/^[a-z][a-z0-9_+/-]*$/i).refine((timezone) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: timezone });
      return true;
    } catch {
      return false;
    }
  }, "Enter a valid timezone such as Europe/London.").optional(),
  conversionRequiresContract: z.boolean().optional(),
  conversionRequiresPayment: z.boolean().optional(),
  autoStartOnboarding: z.boolean().optional(),
});
export type UpdateOrganisationSettingsInput = z.infer<typeof updateOrganisationSettingsSchema>;
