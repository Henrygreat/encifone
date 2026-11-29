\set ON_ERROR_STOP on
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '10s';
SELECT COUNT(*) AS identity_accounts,
       COUNT(*) FILTER (WHERE access_token IS NOT NULL OR refresh_token IS NOT NULL OR id_token IS NOT NULL)
         AS accounts_with_legacy_token_fields
FROM "Account";
COMMIT;
