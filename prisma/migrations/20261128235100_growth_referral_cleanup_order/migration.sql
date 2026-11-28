-- Check the reference after both organisation-owned cascade paths complete.
ALTER TABLE "GrowthReferralAttribution"
    ALTER CONSTRAINT "GrowthReferralAttribution_referralLinkId_formId_fkey"
    DEFERRABLE INITIALLY DEFERRED;
