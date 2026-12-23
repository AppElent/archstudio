---
type: runbook
description: Verify ownership and access on an isolated copy before approving a Clerk issuer change.
version: 1.0.0
---

# Moving to shared Clerk

The database identifies users by the Clerk subject. A matching name or email
does not establish that the same person owns two accounts. Do not accept
tokens from both issuers against these rows. Never change a live issuer as
part of an unattended rollout.

1. With the owner, confirm the current issuer, native Convex audience, target
   issuer and deployment from [environment setup](environments.md).
   Confirm that the public key and issuer belong together. Verify the custom
   hostname, redirect allowlist and session behavior on the current hostname.
   If the issuer and subjects are unchanged, no rewrite is needed.
2. Before any change, require a restorable backup, a tested rollback and a
   maintenance window. Reconcile all tables and row counts with the owner.
   Keep the original data and private mapping outside Git, build artifacts,
   issue trackers and logs. Prove control of both accounts or use the
   provider's verified migration records. Include dormant accounts and
   former collaborators. Stop on any missing or ambiguous identity.
3. On an isolated copy, rehearse the approved one-to-one mapping. Verify
   the complete before and after inventories using the offline check below.
   Independently verify permissions with two different users and a signed-out
   session. Read the portal summary and export to a null cursor, compare with
   the original account and check the other user's rows remain inaccessible.
4. Only after explicit authorization, freeze writes and repeat the inventory
   against the final backup. Stop on drift. Apply only the separately reviewed
   migration and switch issuer and web configuration as one maintenance
   operation. Invalidate previous sessions. Keep writes paused until
   returning users can access their own data and the cross-user checks pass.
   Otherwise restore the matching original data, issuer and web release
   together and recheck access. Do not reverse-map new writes blindly.
5. Enable the account portal entry only after the shared login, custom domain,
   export, privacy notice and rollback are confirmed. Keep the existing
   application available until the replacement is verified.

## Offline check

Run `node scripts/check-account-continuity.mjs` with a de-identified JSON
projection on standard input. No network, writes or real credentials are
needed. The script emits counts only. Invalid input exits nonzero. Its
success proves consistency of the supplied rows, not their completeness,
identity ownership or successful rollout.

Provide `before` and `after` objects, each with a row array for every table
below, including empty arrays. Use the same pseudonyms for both inventories.
Include each stable `_id`, its subject field, relationship identifiers and
permissions. Omit content, personal details and real codes. Instead include a stable,
unique `codeAlias` such as `code_1` for each link-visible document.
Use the same pseudonym for the same code in both snapshots. The checker
refuses an empty inventory. Confirm a genuinely empty deployment separately.
Stop and investigate missing references, including any historical orphan
rows. Do not delete them to satisfy the check.
`verifiedPairs` must list exactly one pair per distinct person represented
in these rows, including unchanged subjects, for example
`[["user_old1","user_new1"],["user_same","user_same"]]`. Pseudonyms must
start with `user_` followed by letters or digits. Never pass a login token.

Every table uses `userId`. Include `roadmaps`, `fields`, `lanes`, `items`,
`milestones`, `dependencies`, `roadmapVersions`, `diagrams`, `diagramVersions`
and `aiUsage`. Include each document's `archived` flag and `visibility`, both
dependency endpoints, parent and lane IDs, and the budget's `day` and
`requests`. Preserve the synthetic `fixture:archstudio:demo` owner verbatim,
outside the mapping. Check the original document links, version history,
archived documents and each daily AI budget. Verify chat token selection
without making a paid request. Shared Clerk supplies the native Convex
audience, while older installations may still need the legacy JWT template.
