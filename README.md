# Deja Vu — project memory for coding agents

[![CI](https://github.com/focaxisdev/deja-vu/actions/workflows/ci.yml/badge.svg)](https://github.com/focaxisdev/deja-vu/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@focaxisdev/deja-vu?logo=npm)](https://www.npmjs.com/package/@focaxisdev/deja-vu)
[![License: MIT](https://img.shields.io/badge/license-MIT-70f0c0.svg)](./LICENSE)
[![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20-7aa7ff.svg)](./package.json)

## New chat. Same repo. Why explain it again?

![Two example sessions: one repeats project context; Deja Vu recalls a relevant decision with its Markdown source.](./docs/assets/deja-vu-hero.svg)

[Try it in 60 seconds](#start-in-60-seconds).

Deja Vu is a three-file, repo-local memory system that any capable coding agent can follow. It keeps durable decisions and constraints beside the code, then loads only the smallest useful slice for the current task.

No database. No vector store. No embeddings. No SaaS. No daemon. No required npm install.

## What's new in v0.10.0

**Save the decision. Skip the transcript.** Ask your agent to use the
[pyramid writeback Skill](./starter-kit/skills/pyramid-writeback/SKILL.md) after a task.

- **Across the project** — Keep “never upload originals” in the summary.
- **For gallery previews** — Record “use WebP except for SVG icons” with its source.
- **Until release** — Track “check the JPEG proposal” and archive it once settled.

No new dependencies. `init` leaves the Skill out. [Six synthetic cases](./docs/pyramid-writeback.md)
check CLI output only. Automatic invocation and RAM or token savings are unverified.

[GitHub Release](https://github.com/focaxisdev/deja-vu/releases/tag/v0.10.0) · [Changelog](./CHANGELOG.md)

![Deja Vu turns tiny repo-local cues into minimal, relevant recall](./docs/assets/deja-vu-preview.svg)

## Start in 60 seconds

Try the synthetic project in the **v0.10.0 GitHub source ZIP** with Node.js 20 or newer.
Run this in an empty directory with `curl` and `unzip`. The recall commands only
read the bundled example and need no package installation or build.

```sh
curl -fsSL https://github.com/focaxisdev/deja-vu/archive/refs/tags/v0.10.0.zip -o deja-vu-0.10.0.zip
unzip -q deja-vu-0.10.0.zip
cd deja-vu-0.10.0/examples/protocol-project
node ../../scripts/deja-vu.mjs recall "protocol-first positioning"
node ../../scripts/deja-vu.mjs recall --max-bytes 32 "protocol-first positioning"
```

You can also download and extract the [source ZIP](https://github.com/focaxisdev/deja-vu/archive/refs/tags/v0.10.0.zip) in a file manager, then run the last three lines from the directory containing `deja-vu-0.10.0`.

The first response has `"incomplete":false`. Its decision says the primary adoption path uses rules, workflow and Markdown memory files. Check `conditions.consequences` for the optional role of the engine and `source` for `memory/decisions/protocol-first-positioning.md`, relative to the example project. At 32 bytes, the complete output is `{"incomplete":true,"items":[]}`.

To try writeback, give your agent `starter-kit/skills/pyramid-writeback/SKILL.md`
from the extracted folder and ask, “Use pyramid-writeback to propose a memory
diff for this task. Show the source and any exceptions before editing.”

## Adopt Deja Vu in your own repository

Copy the three starter files into the matching locations in your repo, adding only files that are missing. If you already have an `AGENTS.md`, keep it and merge the Deja Vu rules into it by hand.

- `starter-kit/AGENTS.md` → `AGENTS.md`
- `starter-kit/memory/summary.md` → `memory/summary.md`
- `starter-kit/memory/impressions.jsonl` → `memory/impressions.jsonl`

Use the same project ID in all three files and fill in your project summary. To use the downloaded CLI, run `node /path/to/deja-vu-0.10.0/scripts/deja-vu.mjs recall "current task"` from your own repo root. See the [starter kit](./starter-kit).

## What changes

| Without Deja Vu | With Deja Vu |
| --- | --- |
| “Here is the architecture again…” | The repo carries a compact project summary. |
| “We already rejected that approach because…” | Accepted decisions survive new chats. |
| “Do not break the workaround from last week…” | Strong task cues route to one to three relevant records. |
| Load a huge notes file or old transcript | Recall project limits and only the details that match. |
| Memory stays trapped in one vendor | Markdown and JSONL travel with the repo. |

Deja Vu does not replay old chats. It helps a new session recognize what it needs to know before planning.

## Why three files?

### `AGENTS.md` — behavior

Tells an agent when to recall, how much to load, what to write back, and what never belongs in memory.

### `memory/summary.md` — durable context

Keeps the current objective, stable constraints, active priorities, accepted decisions, and unresolved follow-ups. It is compact project truth, not a log.

### `memory/impressions.jsonl` — routing cues

Keeps tiny, inspectable routes from task language to the right memory file:

```json
{"schema_version":1,"id":"settings-sync","scope":"project:your-repo","title":"Settings stay server-backed","keywords":["settings","sync","preferences","localstorage"],"record_path":"memory/decisions/settings-sync.md","updated":"2026-08-09","weight":0.9,"status":"active"}
```

This separation matters: rules tell the agent what to do, the summary restores broad context, and impressions prevent broad context from being loaded for every task.

## Recall flow

From this checkout, the agent can run the read-only CLI before substantial work.

```bash
node scripts/deja-vu.mjs recall --max-bytes 2048 "current task"
```

The installed CLI from this source exposes the same command as `deja-vu recall`.
Project-wide constraints can appear even without matching keywords. The default
limit is **2048 UTF-8 bytes** for the entire JSON response.
Use its JSON output as memory context. Each decision carries the conditions and source
needed to check it. An `unresolved` item identifies a file that needs clarification.
When `incomplete` is true, check the budget and cited sources before relying on the result.
See the [scripted recall contract](./docs/scripted-recall.md).

## Agent compatibility

The protocol is vendor-neutral. It is a strong fit when an agent can read repo files, follow project instructions, and update files.

Short prompts are included for:

- [Codex](./starter-kit/prompts/codex.md)
- [Claude Code](./starter-kit/prompts/claude-code.md)
- [Cursor](./starter-kit/prompts/cursor.md)
- [Windsurf](./starter-kit/prompts/windsurf.md)
- [ChatGPT](./starter-kit/prompts/chatgpt.md)
- [Gemini CLI](./starter-kit/prompts/gemini-cli.md)

For chat-only tools, paste the rules and only the relevant memory files manually. Deja Vu is a protocol agents can follow; it does not claim every agent supports it automatically. See [agent compatibility](./docs/agent-compatibility.md).

## Safe by design

Tracked memory is part of the repo and may be public. Write back only context that should change future work:

- accepted decisions and architecture intent
- stable project constraints and preferences
- unresolved follow-ups
- milestone summaries
- sparse recall-quality feedback

Never store secrets, credentials, private keys, customer or user PII, full transcripts, raw logs, or disposable exploration noise.

`deja-vu doctor` validates the required setup and flags obvious secrets, transcript-like content, oversized memory, malformed JSONL, and unresolved feedback routes. It is a guardrail, not a complete secret or PII scanner.

## CLI reference

From your own repo, use the CLI from the [GitHub quickstart](#start-in-60-seconds).
Replace `/path/to` with the directory where you extracted the ZIP.

```bash
node /path/to/deja-vu-0.10.0/scripts/deja-vu.mjs init --agents codex,claude-code
node /path/to/deja-vu-0.10.0/scripts/deja-vu.mjs init --merge-agents
node /path/to/deja-vu-0.10.0/scripts/deja-vu.mjs doctor --json
node /path/to/deja-vu-0.10.0/scripts/deja-vu.mjs explain
```

`init` creates missing files only. It never replaces existing files unless `--force` is explicitly passed. When `AGENTS.md` already exists without Deja Vu rules, the command reports that setup is incomplete; `--merge-agents` appends a marked block to unrelated rules and leaves conflicting or partial blocks for manual review.

Initialization backs up files before overwriting or appending and reports the backup directory. Check `ready` and run `doctor` before use; see [reliability and recovery](docs/reliability.md) for restoration instructions and transaction limits.

Focused tools are also available:

```bash
deja-vu-scan-memory "current task"
deja-vu-lint-memory --memory-root memory
deja-vu-feedback-report --memory-root memory
```

## Protocol and docs

Deja Vu Protocol v0.4 defines the lifecycle:

1. scan tiny cues
2. classify familiarity as none, weak, or strong
3. load the smallest useful memory
4. work normally
5. write back durable context only
6. compact or retire stale memory when recall gets noisy

Start here:

- [Starter kit](./starter-kit/README.md)
- [Demo walkthrough](./docs/demo-walkthrough.md)
- [Protocol](./docs/protocol.md)
- [Comparison with other memory approaches](./docs/comparison.md)
- [Workflow](./docs/workflow.md)
- [Markdown storage contract](./docs/storage-markdown.md)
- [Scripted recall](./docs/scripted-recall.md)
- [Architecture](./docs/architecture.md)
- [llms.txt](./llms.txt)

## Optional semantic engine

The published [0.8.0 npm package](https://www.npmjs.com/package/@focaxisdev/deja-vu/v/0.8.0) contains the original TypeScript semantic recall engine for projects that outgrow manual cue routing. It adds threshold-gated recall and plugin seams for embeddings, storage, scoring, and vector search while keeping Markdown memory canonical.

```bash
npm install @focaxisdev/deja-vu@0.8.0
```

```ts
import { createInMemorySemanticRecallEngine } from "@focaxisdev/deja-vu";

const engine = createInMemorySemanticRecallEngine({
  thresholds: { strong: 0.6, weak: 0.45 },
});
```

Read the [engine guide](./docs/engine/semantic-engine.md) or run the [basic example](./examples/basic/index.ts). The engine is an optional acceleration layer, not the default adoption path.

Repository source includes eligible-candidate selection, bounded prompt output,
and opt-in embedding reuse, [explicit aliases, cache ownership and provenance](docs/engine/recall-lifecycle.md).
These additions are available in the published v0.8.0 package. See the
[update and migration overview](docs/recall-update.md),
[usage examples](docs/engine/recall-efficiency.md), and
[complete hosted acceptance results](docs/actions-acceptance-results.md).

## Contributing

Issues and focused pull requests are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) for the project boundaries and verification commands.

## Development

```bash
npm ci
npm run test:src:readonly
npm run check:links
npm run lint:memory
npm run report:feedback
npm test
```

`npm test` rebuilds `dist` and verifies package contents. Use `test:src:readonly` when you want source tests without build-output side effects.

---

If Deja Vu saves you one repo re-explanation, [star the repository](https://github.com/focaxisdev/deja-vu) so other coding-agent users can find it.
