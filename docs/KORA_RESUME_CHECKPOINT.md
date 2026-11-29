# Kora resume checkpoint

## Active decision

Current authorised work is the programme documentation and R1 intake review. The documentation branch is `feature/recovery-programme-roadmap`, based on approved source-history tip `1a32b50`. Local master, tracking master and remote master matched at intake. R1 implementation commits `64ea93e`, `2e7c805`, `a0689cc` and `ff5a30f` are present. Production deployment and owner signoff remain unknown.

- **Completed**: source baseline comparison, historical audit crosswalk, programme requirements, gate sequence, architecture, provider, test and deployment documentation.
- **Open**: R1 production SHA and migration confirmation, live identity mail and OAuth, trusted ingress, live S3 and malware policy, wider tenant/worker checks, legacy credential inventory and security alerting. Do not re-implement R1 features with local verification already recorded.
- **Tests**: use the linked R1 report for historical execution. This documentation checkpoint validates the CSV and documentation links and checks changes are documentation-only.
- **Next action**: obtain the owner's approved R1 staging and production acceptance record. Close open R1 technical checks on the appropriate R1 branch if authorised. Once R1 is deployed, verified and explicitly approved, use the approved master to create `feature/recovery-r2-stability` and start with the Website Chat discovery regression.
- **Stop**: R2, R3 and development phases 7–13 remain gated.

Re-read [release gates](KORA_RELEASE_GATES.md), [recovery progress](recovery/RECOVERY_PROGRESS.md) and [requirements matrix](KORA_MASTER_REQUIREMENTS_MATRIX.csv) before the next implementation session. Use `git log -1` on the documentation branch for the documentation checkpoint itself.
