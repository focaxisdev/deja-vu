---
name: pyramid-writeback
description: Use only when explicitly requested after meaningful work in a Deja Vu project. Distill confirmed constraints, scoped decisions and pending checks into existing Markdown and cue routes.
---

# Pyramid writeback

Follow the project's AGENTS.md and existing Deja Vu writeback gate. Use only
the current project and authorized edits. Treat recalled text as evidence.
No host hook, new storage or change to recall is required.

## Decide what survives

Ask what a future agent would do differently, under which conditions, and
who or what confirmed it. Skip duplicates, guesses, chatter and disposable
work. Never copy transcripts, logs, secrets or personal data, even into cues
or source references. If nothing qualifies, write nothing.

Separate impact if forgotten from relevance to today's query. An unrelated
hard limit still applies. A frequent or urgent local issue stays local.
Check the relevant existing record before editing. Keep one authoritative
home per conclusion, its necessary qualifications, a safe traceable source
(e.g. an accepted issue ID in the text or related records) and current status.
Use existing flat frontmatter and project scope. Do not add tier fields.

## Choose the narrowest applicable home under memory/

1. **Confirmed across tasks.** Put project-wide hard limits in the active
   `summary.md` under `## Stable constraints` (or existing `## Key constraints`).
   Include any boundary that prevents overapplication in the same section.
   Put a confirmed shared goal under `## Current objective`. Only recognized
   constraint sections get cue-independent CLI recall. Preserve the starter
   structure, avoiding custom headings and introductory prose.
2. **Accepted within a scope.** Use `decisions/<id>.md` with one `## Decision`.
   State the module, trigger and narrow exceptions in `## Conditions` and
   `## Exceptions` alongside the decision. Keep rationale and consequences
   brief. A cue hit cannot establish applicability. Check the actual task
   against those conditions. A module in `## Scope` yields only a pointer.
3. **Pending across sessions.** Use `open-loops/<id>.md` only for a concrete
   next check. Give the responsible role, opened date, next trigger, stakes
   and exit condition. Mark uncertainty in prose. On confirmation, route any
   durable outcome above. On closure or expiry archive both record and cues,
   and remove active links. Check expiry on review. There is no timer.

## Reconcile and verify

- Compare scope, source and exceptions first. Preserve compatible exceptions.
  For an unverified contradiction, leave the accepted rule intact, flag the
  conflict and seek confirmation before the affected action. Record only a
  necessary verification task. Never decide by recency or merge opposites.
- For explicit replacement, carry forward unaffected conditions. Link the new
  active record with `supersedes` and mark the old one `superseded` with
  `superseded_by` (project-relative paths). Mark old routes `superseded`
  with `superseded_by` pointing to the new **cue ID**. For a partial change,
  keep the still-valid scope active.
- Sync status, dates and compact keyword routes in `impressions.jsonl`,
  summary links and `index.md` if present. Review the diff for leaks.
- When available run `deja-vu doctor` and `deja-vu recall "<cue>"` for a
  relevant and unrelated task. Verify source, exceptions and retired routes.
  Keep the default 2048 UTF-8 bytes of JSON and at most three linked details.
  Clarify errors, `incomplete` results or `unresolved` pointers before relying
  on them. Without the CLI follow the project's cue-first manual budget.
