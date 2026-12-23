---
type: contract
description: Read when changing chat, account cleanup or model costs.
version: 1.0.0
status: current
---

# AI usage

A signed-in owner may start ten chat requests per UTC day across all roadmaps
and diagrams. The server validates the document and its size before reserving
a request. The reservation happens before any model traffic. Cancellation and
upstream errors still consume it. A failed quota check stops the request.
The counter bounds requests, not the bill. Each request can run up to eight
iterations with a maximum of 8192 output tokens per model call.

The new `aiUsage` table has one row per Clerk subject. The `by_user` index
supports an atomic read and update. The first request on a new UTC day
overwrites the prior day and count. No prompts, document IDs or responses
are stored. Account export should include the day and count. Deletion must
remove the row, and any change of issuer must preserve the subject mapping.

This is an additive schema change. Existing users start with no row. Deploy
the Convex mutation before the Worker, with no backfill. Retain the table
if rolling back the Worker. Keep the model key server-side. The default is
`claude-sonnet-5-5`. The optional `ANTHROPIC_MODEL` must be supported by
the installed adapter.
