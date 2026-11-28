import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { registerOwner } from "@/modules/identity/service";
import { getGrowthOverview } from "@/modules/growth/overview";
import { createAudience, previewAudience } from "@/modules/growth/audiences";
import { saveCampaign, getCampaign, changeCampaign, listCampaigns } from "@/modules/growth/campaigns";
import { createGrowthForm, listGrowthForms, getFormSubmissions, getPublishedForm, publishGrowthForm, recordEnquiry } from "@/modules/growth/forms";
import { executeWorkflowExecution } from "@/modules/workflows/engine";
import { writeAuditLog } from "@/core/audit";
import { getSocialDraft, listSocialDrafts, reviewSocialDraft, saveSocialDraft } from "@/modules/growth/social";
import { generateContent, getContentDraft, reviewContent, saveContent, saveVoice } from "@/modules/growth/studio";
import * as aiGateway from "@/lib/ai-gateway";
import { getFeedbackReport, recordFeedback } from "@/modules/growth/feedback";
import { createReferralLink, loadReferrals, revokeReferral } from "@/modules/growth/referrals";
import { getAnalytics } from "@/modules/growth/analytics";
import { membershipIdFor } from "../helpers/membership";

it("filters CRM acquisition by organisation, source and cohort without exposing restricted data", async () => {
  async function owner() {
    const id = randomUUID();
    const { userId, organisationId } = await registerOwner({
      name: "Growth owner", email: `growth-${id}@test.clientos.invalid`, password: "password123", organisationName: `Growth ${id}`,
    });
    return { userId, organisationId, membershipId: await membershipIdFor(userId, organisationId), role: "ORGANISATION_OWNER" as const };
  }
  const [acting, foreign] = await Promise.all([owner(), owner()]);
  try {
    const now = new Date();
    await prisma.lead.createMany({ data: [
      { organisationId: acting.organisationId, source: "Referral", status: "CONVERTED" },
      { organisationId: acting.organisationId, source: "Website", status: "QUALIFIED" },
      { organisationId: acting.organisationId, source: "Referral", createdAt: new Date(+now - 31 * 86_400_000) },
      { organisationId: acting.organisationId, source: "Referral", deletedAt: now },
      { organisationId: foreign.organisationId, source: "Referral", status: "CONVERTED" },
    ] });
    const end = new Date();
    await expect(getGrowthOverview(acting, { days: "30" }, end)).resolves.toMatchObject({ total: 2, qualified: 1, converted: 1, conversion: 0.5 });
    await expect(getGrowthOverview(acting, { days: "30", source: "Referral" }, end)).resolves.toMatchObject({
      total: 1, converted: 1, newClients: null, sources: [{ source: "Referral", count: 1 }],
    });
    const trend = (await getGrowthOverview(acting, { days: "7", source: "Referral" }, end)).trend;
    expect(trend.reduce((total, day) => total + day.count, 0)).toBe(1);
    expect(trend.at(-1)).toMatchObject({ date: end.toISOString().slice(0, 10) });
    await expect(getGrowthOverview({ ...acting, role: "CONTRACTOR" }, { days: "30" })).rejects.toThrow(/permission/i);
    await prisma.contact.createMany({ data: [
      { organisationId: acting.organisationId, firstName: "Matching", lastName: "Contact", tags: ["VIP"], language: "en" },
      { organisationId: acting.organisationId, firstName: "Other", lastName: "Contact", tags: ["VIP"], language: "fr" },
      { organisationId: foreign.organisationId, firstName: "Foreign", lastName: "Contact", tags: ["VIP"], language: "en" },
    ] });
    const input = { name: "English VIPs", definition: { match: "AND" as const, rules: [
      { field: "tag" as const, value: "VIP" }, { field: "language" as const, value: "EN" },
    ] } };
    const audienceId = await createAudience(acting, input);
    await expect(previewAudience(acting, audienceId, 1)).resolves.toMatchObject({ total: 1, contacts: [{ firstName: "Matching" }] });
    const anyId = await createAudience(acting, { ...input, name: "Any VIP or English", definition: { ...input.definition, match: "OR" } });
    await expect(previewAudience(acting, anyId, 1)).resolves.toMatchObject({ total: 2 });
    await expect(previewAudience(foreign, audienceId, 1)).rejects.toThrow(/not found/i);
    await expect(createAudience({ ...acting, role: "READ_ONLY_AUDITOR" }, input)).rejects.toThrow(/permission/i);
    await expect(createAudience(acting, input)).rejects.toHaveProperty("issues");

    const draft = { name: "Autumn update", audienceId, subject: "Update", previewText: "", body: "Hello {{first_name}}" };
    await expect(saveCampaign(foreign, draft)).rejects.toHaveProperty("issues");
    const campaign = await saveCampaign(acting, draft);
    await expect(getCampaign(foreign, campaign)).rejects.toThrow(/not found/i);
    expect(await listCampaigns(foreign, 1)).toEqual([]);
    await changeCampaign(acting, campaign, 0, "submit");
    await expect(changeCampaign({ ...acting, role: "SALES_MANAGER" }, campaign, 1, "approve")).rejects.toThrow(/permission/i);
    await expect(changeCampaign(acting, campaign, 0, "approve")).rejects.toHaveProperty("issues");
    await changeCampaign(acting, campaign, 1, "approve");
    await expect(saveCampaign(acting, { ...draft, subject: "Changed" }, { id: campaign, revision: 2 })).rejects.toHaveProperty("issues");
    const copy = await changeCampaign(acting, campaign, 2, "duplicate");
    await expect(getCampaign(acting, copy)).resolves.toMatchObject({ status: "DRAFT", name: "Autumn update (copy)" });
    await changeCampaign(acting, campaign, 2, "cancel");
    await expect(getCampaign(acting, campaign)).resolves.toMatchObject({ status: "CANCELLED" });

    const formId = await createGrowthForm(acting, { title: "Request a quote", description: "Tell us about your enquiry.", collectCompany: true, collectPhone: false });
    const [{ publicKey }] = await listGrowthForms(acting, 1);
    await expect(getPublishedForm(publicKey)).resolves.toBeNull();
    const submit = { requestKey: randomUUID(), firstName: "Enquirer", lastName: "", email: "person@example.test",
      company: "Example", phone: "Ignored", message: "I would like a quote" };
    await expect(recordEnquiry(publicKey, submit)).rejects.toThrow(/not found/i);
    await publishGrowthForm(foreign, formId, true);
    await expect(getPublishedForm(publicKey)).resolves.toBeNull();
    await expect(publishGrowthForm({ ...acting, role: "SALES_MANAGER" }, formId, true)).rejects.toThrow(/permission/i);
    await publishGrowthForm(acting, formId, true);
    await expect(getPublishedForm(publicKey)).resolves.toEqual({ title: "Request a quote", description: "Tell us about your enquiry.", collectCompany: true, collectPhone: false });
    await Promise.all([recordEnquiry(publicKey, submit), recordEnquiry(publicKey, submit)]);
    await expect(getFormSubmissions(acting, formId, 1)).resolves.toMatchObject({
      _count: { submissions: 1 }, submissions: [{ utmSource: null }],
    });
    await expect(getFormSubmissions(foreign, formId, 1)).rejects.toThrow(/not found/i);
    const captured = await prisma.lead.findMany({ where: { organisationId: acting.organisationId, source: "Website form", email: submit.email } });
    expect(captured).toHaveLength(1);
    expect(captured[0]).toMatchObject({ organisationId: acting.organisationId, companyName: "Example", phone: null });
    await expect(listGrowthForms(foreign, 1)).resolves.toEqual([]);
    await publishGrowthForm(acting, formId, false);
    await expect(recordEnquiry(publicKey, { ...submit, requestKey: randomUUID() })).rejects.toThrow(/not found/i);

    const workflow = await prisma.workflowDefinition.create({ data: {
      name: "Recalculate lead score", organisationId: acting.organisationId, triggerEvent: "manual",
      actions: [{ type: "rescore_lead" }],
    } });
    const execute = async (leadId: string, userId: string) => {
      const execution = await prisma.workflowExecution.create({ data: {
        workflowDefinitionId: workflow.id, organisationId: acting.organisationId, payload: { leadId },
      } });
      await writeAuditLog({ organisationId: acting.organisationId, actorUserId: userId, action: "workflow.execution_triggered",
        resourceType: "WorkflowExecution", resourceId: execution.id });
      await executeWorkflowExecution(execution.id);
      return prisma.workflowExecution.findUniqueOrThrow({ where: { id: execution.id } });
    };
    const foreignLead = await prisma.lead.findFirstOrThrow({ where: { organisationId: foreign.organisationId } });
    await expect(execute(foreignLead.id, acting.userId)).rejects.toThrow(/Lead not found/);
    await expect(execute(captured[0].id, foreign.userId)).rejects.toThrow(/cannot manage leads/);
    await expect(execute(captured[0].id, acting.userId)).resolves.toMatchObject({ status: "SUCCEEDED" });

    const post = { title: "Social launch", platform: "LinkedIn" as const, body: "Launch announcement", plannedDate: "2026-11-23" };
    const postId = await saveSocialDraft(acting, post);
    await expect(listSocialDrafts(acting, "2026-11-01", "2026-12-01")).resolves.toMatchObject([{ id: postId }]);
    await expect(listSocialDrafts(foreign, "2026-11-01", "2026-12-01")).resolves.toEqual([]);
    await expect(getSocialDraft(foreign, postId)).rejects.toThrow(/not found/);
    await expect(reviewSocialDraft(foreign, postId, 0, true)).rejects.toHaveProperty("issues");
    await reviewSocialDraft(acting, postId, 0, true);
    await expect(saveSocialDraft(acting, post, { id: postId, revision: 1 })).rejects.toHaveProperty("issues");
    await reviewSocialDraft(acting, postId, 1, false);
    await expect(getSocialDraft(acting, postId)).resolves.toMatchObject({ approvedAt: null, revision: 2 });
    await expect(listSocialDrafts(acting, "2026-11-01", "2026-12-01", "TikTok")).resolves.toEqual([]);
    await saveSocialDraft(acting, { ...post, plannedDate: "2026-12-01" }, { id: postId, revision: 2 });
    await expect(listSocialDrafts(acting, "2026-11-01", "2026-12-01")).resolves.toEqual([]);
    await expect(listSocialDrafts(acting, "2026-12-01", "2026-12-02", post.platform)).resolves.toMatchObject([{ id: postId, revision: 3 }]);

    const brief = { title: "Editorial calendar", kind: "Content calendar" as const, text: "Plan next month" };
    await saveVoice(acting, "Use concise language");
    await saveVoice(foreign, "Foreign guidelines");
    await expect(generateContent(acting, brief)).resolves.toBeNull();
    const AI = vi.spyOn(aiGateway, "completeForOrganisation").mockResolvedValue({
      text: "Editorial draft", provider: "ANTHROPIC", model: "fixture", inputTokens: 32, outputTokens: 12,
    });
    try {
      const contentId = await generateContent(acting, brief);
      expect(contentId).toBeTruthy();
      expect(AI).toHaveBeenCalledWith(acting.organisationId, "growth.content", expect.objectContaining({ prompt: expect.stringContaining("Use concise language") }));
      expect(AI.mock.calls[0][2].prompt).not.toContain("Foreign guidelines");
      await expect(getContentDraft(foreign, contentId!)).rejects.toThrow(/not found/);
      await expect(getContentDraft(acting, contentId!)).resolves.toMatchObject({ generated: true, content: "Editorial draft", approvedAt: null });
      await reviewContent(acting, contentId!, 0, true);
      await expect(saveContent(acting, brief, { id: contentId!, revision: 1 })).rejects.toHaveProperty("issues");
    } finally {
      AI.mockRestore();
    }
    const client = await prisma.client.create({ data: { organisationId: acting.organisationId, name: "Feedback client" } });
    const portal = { organisationId: acting.organisationId, clientId: client.id, portalUserId: randomUUID() };
    const feedback = { requestKey: randomUUID(), recommendation: 10, satisfaction: 5, comment: "Helpful" };
    await expect(recordFeedback({ ...portal, organisationId: foreign.organisationId }, feedback)).rejects.toThrow(/not found/);
    await Promise.all([recordFeedback(portal, feedback), recordFeedback(portal, feedback)]);
    await recordFeedback(portal, { requestKey: randomUUID(), recommendation: 3, satisfaction: 2, comment: "Needs more detail" });
    await expect(getFeedbackReport(acting, 30, 1)).resolves.toMatchObject({ responses: 2, nps: 0, csat: 50 });
    await expect(getFeedbackReport(foreign, 30, 1)).resolves.toMatchObject({ rows: [], responses: 0, nps: null, csat: null });
    await publishGrowthForm(acting, formId, true);
    await expect(createReferralLink(foreign, { clientId: client.id, formId })).rejects.toHaveProperty("issues");
    const link = await createReferralLink(acting, { clientId: client.id, formId });
    await prisma.clientPortalUser.create({ data: { organisationId: acting.organisationId, clientId: client.id,
      email: `referrer-${randomUUID()}@test.clientos.invalid` } }).then((user) =>
        recordEnquiry(publicKey, { ...submit, requestKey: randomUUID(), referralCode: link.code, email: user.email }));
    const referredEmail = "referred@example.test";
    await Promise.all([1, 2].map(() => recordEnquiry(publicKey, { ...submit, email: referredEmail, requestKey: randomUUID(), referralCode: link.code })));
    await expect(loadReferrals(acting, 1)).resolves.toMatchObject({ links: [{ id: link.id, _count: { attributions: 1 } }] });
    await expect(loadReferrals(foreign, 1)).resolves.toMatchObject({ links: [] });
    await revokeReferral(acting, link.id);
    await recordEnquiry(publicKey, { ...submit, email: "after-revocation@example.test", requestKey: randomUUID(), referralCode: link.code, utmSource: "Newsletter" });
    await expect(loadReferrals(acting, 1)).resolves.toMatchObject({ links: [{ active: false, _count: { attributions: 1 } }] });
    await prisma.payment.create({ data: { organisationId: acting.organisationId, providerPaymentId: randomUUID(), status: "SUCCEEDED",
      amountMinor: 12_000, refundedMinor: 2000, currency: "GBP", receivedAt: new Date() } });
    const analytics = await getAnalytics(acting, "30");
    expect(analytics.sources).toEqual([{ source: "Newsletter", count: 1 }]);
    expect(analytics.finance).toEqual([{ currency: "GBP", current: 10_000, previous: 0 }]);
    expect(analytics.rows.find((row) => row.metric === "Attributed referral enquiries")).toMatchObject({ current: 1, previous: 0 });
    await expect(getAnalytics({ ...acting, role: "SALES_REPRESENTATIVE" }, "30")).resolves.toMatchObject({ finance: [] });
    await expect(getAnalytics(foreign, "30")).resolves.toMatchObject({ sources: [], finance: [] });
  } finally {
    for (const owner of [acting, foreign]) {
      await prisma.auditLog.deleteMany({ where: { organisationId: owner.organisationId } });
      await prisma.organisation.delete({ where: { id: owner.organisationId } });
      await prisma.user.delete({ where: { id: owner.userId } });
    }
  }
});
