import crypto from "crypto";
import bcrypt from "bcryptjs";
import { MembershipRole, MembershipStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/core/audit";
import { ValidationError } from "@/lib/api-errors";
import { staffInviteSender } from "./invite-email";
import { Capability, ForbiddenError, roleHasCapability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import type { AcceptInviteInput, InviteMemberInput, RegisterInput, UpdateOrganisationSettingsInput } from "./schemas";

const PASSWORD_HASH_ROUNDS = 12;

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "org"
  );
}

async function generateUniqueSlug(name: string): Promise<string> {
  const base = slugify(name);
  let candidate = base;
  let attempt = 0;
  // Collisions are rare; a short bounded retry with a random suffix is enough.
  while (await prisma.organisation.findUnique({ where: { slug: candidate } })) {
    attempt += 1;
    candidate = `${base}-${crypto.randomBytes(3).toString("hex")}`;
    if (attempt > 10) {
      throw new Error("Could not generate a unique organisation slug.");
    }
  }
  return candidate;
}

/**
 * Registers a new owner and their organisation in one transaction. This is
 * the only path that creates an ORGANISATION_OWNER membership directly â€”
 * every other membership is created via `inviteMember`.
 */
export async function registerOwner(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new Error("An account with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS);
  const slug = await generateUniqueSlug(input.organisationName);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: input.name, email: input.email, passwordHash },
    });
    const organisation = await tx.organisation.create({
      data: { name: input.organisationName, slug },
    });
    const membership = await tx.membership.create({
      data: {
        userId: user.id,
        organisationId: organisation.id,
        role: MembershipRole.ORGANISATION_OWNER,
        status: MembershipStatus.ACTIVE,
        isDefault: true,
      },
    });
    return { user, organisation, membership };
  });

  await writeAuditLog({
    organisationId: result.organisation.id,
    actorUserId: result.user.id,
    action: "organisation.created",
    resourceType: "Organisation",
    resourceId: result.organisation.id,
  });
  await writeAuditLog({
    organisationId: result.organisation.id,
    actorUserId: result.user.id,
    action: "membership.created",
    resourceType: "Membership",
    resourceId: result.membership.id,
    metadata: { role: result.membership.role },
  });

  return { userId: result.user.id, organisationId: result.organisation.id };
}

function requireInviteManager(acting: ActiveMembership) {
  if (!roleHasCapability(acting.role, Capability.ORG_MANAGE_MEMBERS)) {
    throw new ForbiddenError("You do not have permission to manage invitations.");
  }
}

const hashInviteToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export async function inviteMember(acting: ActiveMembership, input: InviteMemberInput) {
  requireInviteManager(acting);
  if (input.role === MembershipRole.PLATFORM_SUPER_ADMIN || input.role === MembershipRole.ORGANISATION_OWNER ||
    (input.role === MembershipRole.ORGANISATION_ADMIN && acting.role !== MembershipRole.ORGANISATION_OWNER)) {
    throw new ForbiddenError("You cannot grant this role.");
  }
  const send = staffInviteSender();
  if (!send) throw new ValidationError(["Configure a verified staff invitation sender before issuing invitations."]);
  const { organisationId } = acting;
  const email = input.email.trim().toLowerCase();
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const invite = { inviteToken: null, inviteTokenHash: hashInviteToken(token),
    invitedAt: now, inviteExpiresAt: new Date(now.getTime() + 86_400_000) };
  const membership = await prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({ where: { email }, update: {}, create: { email } });
    const existing = await tx.membership.findUnique({ where: { userId_organisationId: { userId: user.id, organisationId } } });
    if (existing && (existing.status !== MembershipStatus.INVITED || existing.role !== input.role)) {
      throw new ValidationError(["An existing membership or invitation conflicts with this request."]);
    }
    const record = existing
      ? await tx.membership.update({ where: { id: existing.id, status: MembershipStatus.INVITED, role: input.role }, data: invite })
      : await tx.membership.create({ data: { ...invite, userId: user.id, organisationId, role: input.role, status: MembershipStatus.INVITED } });
    await writeAuditLog({ organisationId, actorUserId: acting.userId, action: existing ? "membership.invite_resent" : "membership.invited",
      resourceType: "Membership", resourceId: record.id, metadata: { role: record.role } }, tx);
    return record;
  });
  try {
    await send(email, token);
  } catch {
    throw new ValidationError(["Invitation delivery could not be confirmed. Resend it to issue a new link."]);
  }
  return { membershipId: membership.id };
}

export async function revokeStaffInvite(acting: ActiveMembership, id: string) {
  requireInviteManager(acting);
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.membership.updateMany({
      where: { id, organisationId: acting.organisationId, status: MembershipStatus.INVITED,
        role: { notIn: acting.role === MembershipRole.ORGANISATION_OWNER
          ? [MembershipRole.PLATFORM_SUPER_ADMIN, MembershipRole.ORGANISATION_OWNER]
          : [MembershipRole.PLATFORM_SUPER_ADMIN, MembershipRole.ORGANISATION_OWNER, MembershipRole.ORGANISATION_ADMIN] } },
      data: { inviteToken: null, inviteTokenHash: null, inviteExpiresAt: null },
    });
    if (!count) throw new ValidationError(["Invitation is unavailable."]);
    await writeAuditLog({ organisationId: acting.organisationId, actorUserId: acting.userId, action: "membership.invite_revoked",
      resourceType: "Membership", resourceId: id }, tx);
  });
}

export async function acceptInvite(input: AcceptInviteInput, signedInUserId?: string) {
  const invalid = () => new ValidationError(["The invitation is invalid, expired, or already used."]);
  if (!/^[a-f0-9]{64}$/.test(input.token)) throw invalid();
  const digest = hashInviteToken(input.token);
  const pending = await prisma.membership.findUnique({ where: { inviteTokenHash: digest }, select: { userId: true, id: true } });
  if (!pending) throw invalid();
  if (signedInUserId && signedInUserId !== pending.userId) throw new ForbiddenError("Sign in with the invited account.");
  const passwordHash = !signedInUserId && input.password ? await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS) : null;
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${pending.userId} FOR UPDATE`;
    const record = await tx.membership.findFirst({
      where: { id: pending.id, inviteTokenHash: digest, status: MembershipStatus.INVITED, inviteExpiresAt: { gt: new Date() } },
      select: { id: true, userId: true, organisationId: true, role: true },
    });
    if (!record) throw invalid();
    if (record.role === MembershipRole.PLATFORM_SUPER_ADMIN || record.role === MembershipRole.ORGANISATION_OWNER) throw invalid();
    if (!signedInUserId) {
      if (!passwordHash) throw new ForbiddenError("Sign in with the invited account or choose a password for a new account.");
      const updated = await tx.user.updateMany({
        where: { id: record.userId, passwordHash: null, emailVerified: null,
          accounts: { none: {} }, memberships: { none: { status: { not: MembershipStatus.INVITED } } } },
        data: { passwordHash, emailVerified: new Date(), ...(input.name ? { name: input.name } : {}) },
      });
      if (!updated.count) throw new ForbiddenError("Sign in with the invited account.");
    }
    const claimed = await tx.membership.updateMany({
      where: { id: record.id, status: MembershipStatus.INVITED, inviteTokenHash: digest, inviteExpiresAt: { gt: new Date() } },
      data: { status: MembershipStatus.ACTIVE, inviteToken: null, inviteTokenHash: null, inviteExpiresAt: null },
    });
    if (!claimed.count) throw invalid();
    await writeAuditLog({ organisationId: record.organisationId, actorUserId: record.userId,
      action: "membership.invite_accepted", resourceType: "Membership", resourceId: record.id, metadata: { role: record.role } }, tx);
    return { userId: record.userId, organisationId: record.organisationId };
  });
}
export async function listMembers(acting: ActiveMembership) {
  if (!roleHasCapability(acting.role, Capability.ORG_VIEW_MEMBERS)) {
    throw new ForbiddenError("You do not have permission to view members of this organisation.");
  }

  return prisma.membership.findMany({
    where: { organisationId: acting.organisationId },
    select: { id: true, userId: true, organisationId: true, role: true, status: true, isDefault: true, invitedAt: true, createdAt: true, updatedAt: true, user: { select: { id: true, name: true, email: true, image: true } } },
    orderBy: { createdAt: "asc" },
  });
}

/**
 * Lets an already-registered user spin up an additional organisation they
 * own, independent of the one created at registration. This is how a single
 * person ends up with multiple orgs to switch between (see docs/MASTER_ROADMAP.md
 * Phase 1 acceptance criteria) without needing a separate invite flow.
 */
export async function createOrganisationForExistingUser(userId: string, name: string) {
  const slug = await generateUniqueSlug(name);

  const result = await prisma.$transaction(async (tx) => {
    const organisation = await tx.organisation.create({ data: { name, slug } });
    const membership = await tx.membership.create({
      data: {
        userId,
        organisationId: organisation.id,
        role: MembershipRole.ORGANISATION_OWNER,
        status: MembershipStatus.ACTIVE,
        isDefault: false,
      },
    });
    return { organisation, membership };
  });

  await writeAuditLog({
    organisationId: result.organisation.id,
    actorUserId: userId,
    action: "organisation.created",
    resourceType: "Organisation",
    resourceId: result.organisation.id,
  });

  return { organisationId: result.organisation.id, name: result.organisation.name };
}

export async function canSwitchToOrganisation(userId: string, organisationId: string) {
  const membership = await prisma.membership.findFirst({
    where: { userId, organisationId, status: MembershipStatus.ACTIVE },
  });
  return Boolean(membership);
}

export async function getOrganisationSettings(acting: ActiveMembership) {
  if (!roleHasCapability(acting.role, Capability.ORG_VIEW_MEMBERS)) {
    throw new ForbiddenError("You do not have permission to view this organisation's settings.");
  }
  const organisation = await prisma.organisation.findUniqueOrThrow({
    where: { id: acting.organisationId },
    select: {
      id: true,
      name: true,
      timezone: true,
      companyRegistrationNumber: true,
      businessAddress: true,
      conversionRequiresContract: true,
      conversionRequiresPayment: true,
      autoStartOnboarding: true,
    },
  });
  return { ...organisation, canEdit: roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS) };
}

/**
 * The lead-to-client conversion gate (docs/MASTER_ROADMAP.md 2.7) â€” the
 * first real use of Capability.ORG_UPDATE_SETTINGS since it was modelled
 * in Phase 1 with no feature behind it yet.
 */
export async function updateOrganisationSettings(acting: ActiveMembership, input: UpdateOrganisationSettingsInput) {
  if (!roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS)) {
    throw new ForbiddenError("You do not have permission to update this organisation's settings.");
  }

  const organisation = await prisma.organisation.update({
    where: { id: acting.organisationId },
    data: input,
    select: {
      id: true,
      name: true,
      timezone: true,
      companyRegistrationNumber: true,
      businessAddress: true,
      conversionRequiresContract: true,
      conversionRequiresPayment: true,
      autoStartOnboarding: true,
    },
  });

  await writeAuditLog({
    organisationId: acting.organisationId,
    actorUserId: acting.userId,
    action: "organisation.settings_updated",
    resourceType: "Organisation",
    resourceId: acting.organisationId,
    metadata: { fields: Object.keys(input) },
  });

  return organisation;
}
