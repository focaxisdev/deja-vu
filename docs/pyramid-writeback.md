# Optional pyramid writeback

For a project already using Deja Vu, open the [Skill](../starter-kit/skills/pyramid-writeback/SKILL.md)
from this checkout or the same path under a locally installed package. Supply it
to the agent explicitly, for example:

> Follow AGENTS.md and use pyramid-writeback on this completed task. Show the
> smallest proposed memory diff, its evidence and anything still in dispute.

Review before applying. No host invocation is guaranteed. The Skill adds a
decision checklist to the existing [writeback gate](protocol.md#3-writeback)
and [Markdown layout](storage-markdown.md). Importance guides retention,
while task cues guide detail selection. No score, extra index or second copy
of the decision is needed. Goals belong in the summary but do not inherit
the [CLI's cue-independent constraint behavior](scripted-recall.md).

## Reproduce the comparison

From this checkout with dev dependencies installed, run:

```sh
npm run build
node --test --test-name-pattern="pyramid writeback" dist/tests/memory-cli.test.js
```

The two tests initialize separate temporary projects and replay these
synthetic inputs in order. Each uses the unchanged CLI with its default
budget. They compare hand-authored records, varying only the heading for
“Only for gallery previews.” The first layout uses the general Markdown
contract with a separate module scope. The second follows the checklist.
Both are possible today. A writer already using `## Conditions` gets the
same result without the Skill.

| Input and check | Existing layout with `## Scope` | Skill layout with `## Conditions` |
| --- | --- | --- |
| G1. Never upload originals. Recall `typography`. | Project constraint only | Same |
| G2. Gallery previews use PNG except SVG icons. Recall `preview`. | Pointer to G2 for review | G2 with the gallery limit and SVG exception |
| G3. Someone suggests JPEG without approval. Verify before release. | G2 unchanged, plus verification pointer | G2 unchanged with qualifications, plus verification pointer |
| G4. Approved WebP explicitly replaces PNG, preserving the exception. | Pointer moves to G4, G3 still pending | Only G4 as a decision with both qualifications, G3 still pending |
| G5. Reject the JPEG proposal. Recall `verify` and `preview`. | No G3 pointer, G4 still routed | Same retirement, G4 still qualified |
| Paste synthetic chatter with speaker labels. | Reject draft on transcript warning | Same |

G1 also accompanies each later result. The tests check full JSON including
source and `incomplete`, the 2048-byte UTF-8 stdout ceiling and `doctor`
diagnostics. The noise control deliberately contaminates a disposable draft,
then restores the clean record. `doctor` warns on this pattern. The author
must still reject unsafe material even when checks are silent.

This is a storage and readback contract check. It cannot establish how often
an agent invokes the Skill, extracts correctly or rejects noise. For a model
A/B, give fresh sessions the same inputs above without the expected outputs,
hold model, effort and tools fixed, and add the Skill only in the second arm.
Inspect actual diffs and recall results against the table. Record extraction
cost separately. No model A/B, token savings or RAM measurements are implied.
