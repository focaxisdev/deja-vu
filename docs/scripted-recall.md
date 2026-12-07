# Scripted Recall

Scripted recall lets a host scan for familiarity before spending tokens on memory files.

## Bounded agent recall

Before substantial work, run the command from the project root. A local installation built from this source exposes `deja-vu recall`.

```bash
node scripts/deja-vu.mjs recall --memory-root docs/examples/settings-project/memory --max-bytes 2048 "settings sync"
```

Pass stdout directly as project memory. The default ceiling is 2048 UTF-8 bytes for the entire JSON object including the final newline. The file-based CLI has no model tokenizer. `--max-bytes` must allow at least the empty envelope. Invalid setup, unreadable routes and invalid arguments produce a nonzero exit with a diagnostic on stderr.

- **Decisions.** Active, project-scoped Markdown under `memory/decisions/` with a single `## Decision` supplies the decision text. Consequences, constraints, conditions and exceptions travel with it. A separate scope or applicability field must agree with the project identity to yield a decision. The source path identifies the canonical file in the working tree. Treat prose conditions as written.
- **Project constraints.** The active project summary can explicitly declare key, stable or project-wide constraints in level-two sections. Each complete section travels ahead of ranked results, even with zero cue overlap. An unrecognized summary section can narrow applicability and prevents automatic project-wide use. The v0.4 protocol identifies projects only. Module and path applicability require independent evidence.
- **Unresolved sources.** A matched summary route, open loop or unsupported Markdown shape yields a file pointer for clarification. Multiple cues to one unsectioned summary produce one pointer. The CLI uses the protocol's flat frontmatter and Markdown headings. Unrecognized introductions, ambiguous structures and unfamiliar decision fields require source review. Keep decision qualifications in the decision or its condition sections.
- **Selection and budget.** The scanner's cue score ranks active routes. Recall considers distinct sources scoring at least 0.35 and reads at most three linked details. Archived and superseded records supply no decisions. A unit is emitted whole or omitted. Check `incomplete` for omissions due to the byte budget or detail limit. An empty list with `incomplete: true` can mean even the required constraints did not fit. Use a larger budget or clarify the source before acting.

## Legacy cue scanner

To inspect cue scores and route diagnostics, run:

```bash
node scripts/dejavu-scan-memory.mjs "current task or user request"
```

After npm installation, the same scanner can be exposed as:

```bash
deja-vu-scan-memory "current task or user request"
```

The unified optional CLI also provides setup and health checks:

```bash
deja-vu init --dry-run
deja-vu doctor
deja-vu explain
```

The companion linter checks whether the impression index is structurally usable:

```bash
deja-vu-lint-memory
```

The linter also warns about low-quality cue routes that make future recall more expensive:

- too few or too many keywords
- duplicate keywords inside one record
- too many generic keywords
- duplicate keyword sets across records
- invalid recall feedback outcomes
- invalid weight, status, scope, date, or unsafe record paths

## Inputs

In project mode (default or `--memory-root`), the script requires all three
setup files to exist as files:

- `memory/impressions.jsonl`
- `memory/summary.md`
- `AGENTS.md`

For weak/strong results it also checks returned route targets and their lifecycle
metadata, including successor links. These local validation reads do not inject
record bodies into the agent context: the reported loading budget measures
context loading, not filesystem I/O. Run `doctor` for a full health check.

Use `--memory-root` for another project's memory directory. Use `--file`
only for a standalone cue-index scan: it validates JSONL schema but does not
validate setup files or target documents; the host owns those checks.

```bash
node scripts/dejavu-scan-memory.mjs --memory-root ./examples/protocol-project/memory "protocol memory"
node scripts/dejavu-scan-memory.mjs --file ./memory/impressions.jsonl "protocol memory"
```

Each line is one impression record as defined in `docs/impression-layer.md`.

## Output

The script prints JSON:

```json
{
  "matched": true,
  "level": "weak",
  "score": 0.5,
  "matches": [
    {
      "id": "decision-protocol-first",
      "title": "Protocol-first positioning",
      "record_path": "memory/decisions/protocol-first-positioning.md",
      "score": 0.5,
      "matched_keywords": ["protocol", "memory"]
    }
  ],
  "budget": {
    "impression_scan": 1,
    "summaries_loaded": 0,
    "detail_records_loaded": 0,
    "why_loaded": ["cue scan found a weak familiarity match"]
  },
  "feedback_hint": {
    "outcomes": ["helpful", "irrelevant", "missed", "overloaded"],
    "write_to": "memory/recall-feedback.jsonl"
  },
  "diagnostics": []
}
```

If any required setup file is missing, project mode returns
`ok: false, level: "not_initialized"` and exit code 1 with a bootstrap hint.
Malformed JSONL, invalid schema, and unusable matched routes return
`ok: false, level: "error"` and exit code 1. Healthy scans (including `none`)
return `ok: true` and exit code 0. Never interpret an error as no familiarity.
The linter, doctor, and feedback report also return nonzero on validation errors.

## Host Workflow

1. Run the script before substantial planning, coding, or answering.
2. Treat `none` as permission to avoid detailed memory reads.
3. Treat `not_initialized` as a setup problem and create the three required files.
4. Treat `weak` as a reason to read `memory/summary.md`.
5. Treat `strong` as a reason to open one to three linked records before planning.
6. Watch `budget` before loading more memory.
7. Record recall feedback only when the result should tune future cue quality.
8. Continue to apply normal writeback and compaction rules after work completes.

Stop recall on `error`; repair the indicated record or route first.

## Bootstrap Rule

When installing Deja Vu into a project, copy or create the three required files:

- `AGENTS.md`
- `memory/impressions.jsonl`
- `memory/summary.md`

Optional scale-up files:

- `memory/recall-feedback.jsonl`
- `memory/decisions/`
- `memory/open-loops/`

The script is intentionally small and optional. Hosts may replace it with a faster native implementation, but the input and output contract should stay stable.

Add `memory/decisions/`, `memory/open-loops/`, `memory/events/`, or `memory/index.md` only when the project has enough durable memory to justify them.

Run the linter after bootstrap and after memory file migrations:

```bash
node scripts/dejavu-lint-memory.mjs
```

## Recall Feedback

Use `memory/recall-feedback.jsonl` as a small reward signal for the memory system.

Each line is one JSON object:

```json
{"schema_version":1,"query":"release feedback memory","matched_id":"decision-protocol-first","outcome":"helpful","created":"2026-04-24T12:00:00Z","note":"The decision record prevented a duplicate engine-first proposal."}
```

Allowed outcomes:

- `helpful`
- `irrelevant`
- `missed`
- `overloaded`

Do not log every scan. Add feedback only when it should change future keywords, weights, summaries, thresholds, or supersession.
