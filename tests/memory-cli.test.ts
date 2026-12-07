import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseExpectedCliFailure } from "./helpers/cli-errors.js";

const root = process.cwd();
const unifiedCli = join(root, "scripts", "deja-vu.mjs");
const scanScript = join(root, "scripts", "dejavu-scan-memory.mjs");
const lintScript = join(root, "scripts", "dejavu-lint-memory.mjs");
const feedbackReportScript = join(root, "scripts", "dejavu-feedback-report.mjs");

function runJson(script: string, args: string[], cwd: string) {
  return JSON.parse(execFileSync(process.execPath, [script, ...args], { cwd, encoding: "utf8" }));
}

function runJsonAllowFailure(script: string, args: string[], cwd: string) {
  try {
    return runJson(script, args, cwd);
  } catch (error) {
    return parseExpectedCliFailure(error);
  }
}

function runCliJson(args: string[], cwd: string) {
  return runJson(unifiedCli, [...args, "--json"], cwd);
}

function runCliJsonAllowFailure(args: string[], cwd: string) {
  return runJsonAllowFailure(unifiedCli, [...args, "--json"], cwd);
}

test("scan CLI reports unmatched when overlap stays below threshold", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-scan-"));
  const memory = join(project, "memory");
  mkdirSync(memory);
  writeFileSync(
    join(memory, "impressions.jsonl"),
    [
      JSON.stringify({
        schema_version: 1,
        id: "one",
        scope: "project:test",
        title: "Alpha memory",
        keywords: ["alpha", "beta", "gamma"],
        record_path: "memory/summary.md",
        updated: "2026-04-21",
        status: "active",
      }),
      "",
    ].join("\n"),
    "utf8",
  );

  const result = runJson(scanScript, ["--file", "memory/impressions.jsonl", "alpha delta epsilon zeta eta theta"], project);

  assert.equal(result.level, "none");
  assert.equal(result.matched, false);
  assert.equal(result.matches.length, 1);
  assert.equal(result.budget.impression_scan, 1);
  assert.equal(result.budget.summaries_loaded, 0);
  assert.deepEqual(result.feedback_hint.outcomes, ["helpful", "irrelevant", "missed", "overloaded"]);
  assert.ok(result.writeback_hint.after_work.includes("durable decision -> memory/decisions/ + memory/impressions.jsonl"));
});

test("scan CLI distinguishes missing setup from no familiarity", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-scan-missing-"));

  const result = runJsonAllowFailure(scanScript, ["settings refactor"], project);

  assert.equal(result.level, "not_initialized");
  assert.equal(result.matched, false);
  assert.equal(result.budget.impression_scan, 0);
  assert.equal(result.bootstrap_hint.required_files.length, 3);
});

test("lint CLI validates impression records and linked paths", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-lint-"));
  const memory = join(project, "memory");
  mkdirSync(memory);
  writeFileSync(join(memory, "summary.md"), "# Summary\n", "utf8");
  writeFileSync(
    join(memory, "impressions.jsonl"),
    [
      JSON.stringify({
        schema_version: 1,
        id: "summary",
        scope: "project:test",
        title: "Summary",
        keywords: ["summary"],
        record_path: "memory/summary.md",
        updated: "2026-04-21",
        status: "active",
      }),
      "",
    ].join("\n"),
    "utf8",
  );

  const result = runJson(lintScript, [], project);

  assert.equal(result.ok, true);
  assert.equal(result.error_count, 0);
});

test("lint CLI warns about low-quality impression cues", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-lint-cues-"));
  const memory = join(project, "memory");
  mkdirSync(memory);
  writeFileSync(join(memory, "summary.md"), "# Summary\n", "utf8");
  writeFileSync(join(memory, "decision.md"), "# Decision\n", "utf8");
  writeFileSync(
    join(memory, "impressions.jsonl"),
    [
      JSON.stringify({
        schema_version: 1,
        id: "summary",
        scope: "project:test",
        title: "Summary",
        keywords: ["project", "memory", "summary", "project"],
        record_path: "memory/summary.md",
        updated: "2026-04-21",
        status: "active",
      }),
      JSON.stringify({
        schema_version: 1,
        id: "decision",
        scope: "project:test",
        title: "Decision",
        keywords: ["summary", "memory", "project"],
        record_path: "memory/decision.md",
        updated: "2026-04-21",
        status: "active",
      }),
      "",
    ].join("\n"),
    "utf8",
  );

  const result = runJson(lintScript, [], project);
  const messages = result.diagnostics.map((item: { message: string }) => item.message);

  assert.equal(result.ok, true);
  assert.equal(result.error_count, 0);
  assert.ok(messages.includes("keywords contain duplicate cue terms"));
  assert.ok(messages.includes("keywords rely on too many generic cue terms"));
  assert.ok(messages.includes("duplicate keyword set across impression records"));
});

test("lint CLI validates recall feedback records", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-feedback-"));
  const memory = join(project, "memory");
  mkdirSync(memory);
  writeFileSync(join(memory, "summary.md"), "# Summary\n", "utf8");
  writeFileSync(
    join(memory, "impressions.jsonl"),
    [
      JSON.stringify({
        schema_version: 1,
        id: "summary",
        scope: "project:test",
        title: "Summary",
        keywords: ["summary", "recall", "feedback"],
        record_path: "memory/summary.md",
        updated: "2026-04-21",
        status: "active",
        weight: 0.5,
      }),
      "",
    ].join("\n"),
    "utf8",
  );
  writeFileSync(
    join(memory, "recall-feedback.jsonl"),
    [
      JSON.stringify({
        schema_version: 1,
        query: "summary recall",
        matched_id: "summary",
        outcome: "helpful",
        created: "2026-04-24T12:00:00Z",
      }),
      JSON.stringify({
        schema_version: 1,
        query: "noisy recall",
        outcome: "confusing",
        created: "today",
      }),
      "",
    ].join("\n"),
    "utf8",
  );

  const result = runJsonAllowFailure(lintScript, [], project);
  const messages = result.diagnostics.map((item: { message: string }) => item.message);

  assert.equal(result.ok, false);
  assert.equal(result.error_count, 1);
  assert.ok(messages.includes("feedback outcome must be helpful, irrelevant, missed, or overloaded"));
  assert.ok(messages.includes("feedback created should use YYYY-MM-DD or ISO timestamp"));
});

test("lint CLI checks Markdown memory lifecycle records", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-lint-markdown-"));
  const memory = join(project, "memory");
  mkdirSync(memory);
  mkdirSync(join(memory, "decisions"));
  mkdirSync(join(memory, "open-loops"));
  writeFileSync(
    join(memory, "summary.md"),
    [
      "---",
      "id: summary",
      "title: Summary",
      "status: active",
      "scope: project:test",
      "updated: 2026-04-21",
      "---",
      "",
      "# Summary",
      "",
    ].join("\n"),
    "utf8",
  );
  writeFileSync(
    join(memory, "decisions", "bad.md"),
    [
      "---",
      "id: bad-decision",
      "title: Bad Decision",
      "status: active",
      "scope: project:test",
      "updated: 2026-04-21",
      "---",
      "",
      "# Bad Decision",
      "## Decision",
      "Do this.",
      "",
    ].join("\n"),
    "utf8",
  );
  writeFileSync(
    join(memory, "open-loops", "bad.md"),
    [
      "---",
      "id: bad-loop",
      "title: Bad Loop",
      "status: active",
      "scope: project:test",
      "updated: 2026-04-21",
      "---",
      "",
      "# Bad Loop",
      "## Owner",
      "agent",
      "",
    ].join("\n"),
    "utf8",
  );
  writeFileSync(
    join(memory, "impressions.jsonl"),
    [
      JSON.stringify({
        schema_version: 1,
        id: "summary",
        scope: "project:test",
        title: "Summary",
        keywords: ["summary", "recall", "feedback"],
        record_path: "memory/summary.md",
        updated: "2026-04-21",
        status: "active",
      }),
      "",
    ].join("\n"),
    "utf8",
  );

  const result = runJson(lintScript, [], project);
  const messages = result.diagnostics.map((item: { message: string }) => item.message);

  assert.equal(result.ok, true);
  assert.ok(messages.includes("decision record missing ## Rationale"));
  assert.ok(messages.includes("decision record missing ## Consequences"));
  assert.ok(messages.includes("open-loop record missing ## Next trigger"));
  assert.ok(messages.includes("open-loop record missing ## Why it matters"));
});

test("feedback report summarizes recall outcomes into maintenance suggestions", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-feedback-report-"));
  const memory = join(project, "memory");
  mkdirSync(memory);
  writeFileSync(
    join(memory, "recall-feedback.jsonl"),
    [
      JSON.stringify({
        schema_version: 1,
        query: "architecture decision",
        matched_id: "decision-architecture",
        outcome: "helpful",
        created: "2026-04-24T12:00:00Z",
      }),
      JSON.stringify({
        schema_version: 1,
        query: "missed preference",
        outcome: "missed",
        created: "2026-04-24T12:00:00Z",
      }),
      JSON.stringify({
        schema_version: 1,
        query: "noisy engine",
        matched_id: "decision-architecture",
        outcome: "irrelevant",
        created: "2026-04-24T12:00:00Z",
      }),
      "",
    ].join("\n"),
    "utf8",
  );

  const result = runJson(feedbackReportScript, [], project);

  assert.equal(result.feedback_file_found, true);
  assert.equal(result.totals.helpful, 1);
  assert.equal(result.totals.missed, 1);
  assert.ok(result.routes.some((route: { matched_id: string; suggestions: string[] }) => route.matched_id === "unmatched" && route.suggestions.includes("add aliases, keywords, or a new impression route")));
});

test("unified CLI init dry-run does not create files", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-init-dry-"));

  const result = runCliJson(["init", "--dry-run", "--project-id", "project:dry-run", "--agents", "codex"], project);

  assert.equal(result.ok, true);
  assert.equal(result.ready, true);
  assert.equal(result.dry_run, true);
  assert.equal(result.project_id, "project:dry-run");
  assert.ok(result.operations.some((item: { operation: string; path: string }) => item.operation === "create" && item.path.endsWith("AGENTS.md")));
  assert.equal(existsSync(join(project, "AGENTS.md")), false);
  assert.equal(existsSync(join(project, "memory", "summary.md")), false);
  assert.equal(existsSync(join(project, "prompts", "codex.md")), false);
});

test("unified CLI init creates memory files and flags existing AGENTS.md for a safe merge", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-init-"));
  writeFileSync(join(project, "AGENTS.md"), "# Existing rules\n", "utf8");

  const result = runCliJson(["init", "--project-id", "project:sample", "--agents", "codex"], project);

  assert.equal(result.ok, true);
  assert.equal(result.ready, false);
  assert.ok(result.required_action.includes("--merge-agents"));
  assert.ok(result.operations.some((item: { operation: string; path: string }) => item.operation === "manual_merge" && item.path.endsWith("AGENTS.md")));
  assert.equal(readFileSync(join(project, "AGENTS.md"), "utf8"), "# Existing rules\n");
  assert.ok(readFileSync(join(project, "memory", "summary.md"), "utf8").includes("scope: project:sample"));
  assert.ok(readFileSync(join(project, "memory", "impressions.jsonl"), "utf8").includes('"scope":"project:sample"'));
  assert.equal(existsSync(join(project, "prompts", "codex.md")), true);
});

test("unified CLI init can append an idempotent rules block to existing AGENTS.md", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-init-merge-"));
  const agentsPath = join(project, "AGENTS.md");
  writeFileSync(agentsPath, "# Existing rules\n\nKeep this line.\n", "utf8");

  const first = runCliJson(["init", "--project-id", "project:sample", "--merge-agents"], project);
  const afterFirst = readFileSync(agentsPath, "utf8");
  const second = runCliJson(["init", "--project-id", "project:sample", "--merge-agents"], project);
  const afterSecond = readFileSync(agentsPath, "utf8");

  assert.equal(first.ready, true);
  assert.ok(first.operations.some((item: { operation: string; path: string }) => item.operation === "append" && item.path.endsWith("AGENTS.md")));
  assert.ok(afterFirst.startsWith("# Existing rules\n\nKeep this line.\n"));
  assert.ok(afterFirst.includes("<!-- deja-vu:rules:start -->"));
  assert.ok(afterFirst.includes("Scope: `project:sample`"));
  assert.ok(afterFirst.includes("### Memory Identity"));
  assert.ok(!afterFirst.includes("Replace `project:sample`"));
  assert.equal(afterFirst.match(/<!-- deja-vu:rules:start -->/g)?.length, 1);
  assert.equal(second.ready, true);
  assert.ok(second.operations.some((item: { operation: string; path: string }) => item.operation === "skip" && item.path.endsWith("AGENTS.md")));
  assert.equal(afterSecond, afterFirst);
});

test("unified CLI doctor reports missing required files", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-doctor-missing-"));

  const result = runCliJsonAllowFailure(["doctor"], project);

  assert.equal(result.ok, false);
  assert.equal(result.error_count, 3);
  assert.ok(result.diagnostics.some((item: { message: string }) => item.message === "Missing AGENTS.md"));
  assert.ok(result.diagnostics.some((item: { message: string }) => item.message === "Missing memory/summary.md"));
  assert.ok(result.diagnostics.some((item: { message: string }) => item.message === "Missing memory/impressions.jsonl"));
});

test("unified CLI doctor rejects an AGENTS.md without Deja Vu recall rules", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-doctor-rules-"));
  const memory = join(project, "memory");
  mkdirSync(memory);
  writeFileSync(join(project, "AGENTS.md"), "# Existing rules\n", "utf8");
  writeFileSync(join(memory, "summary.md"), "# Summary\n", "utf8");
  writeFileSync(
    join(memory, "impressions.jsonl"),
    `${JSON.stringify({
      schema_version: 1,
      id: "summary",
      scope: "project:test",
      title: "Summary",
      keywords: ["summary", "project", "constraints"],
      record_path: "memory/summary.md",
      updated: "2026-05-16",
      status: "active",
    })}\n`,
    "utf8",
  );

  const result = runCliJsonAllowFailure(["doctor"], project);

  assert.equal(result.ok, false);
  assert.ok(result.diagnostics.some((item: { message: string }) => item.message === "AGENTS.md does not include Deja Vu recall rules"));
});

test("unified CLI doctor catches unresolved feedback and obvious secrets", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-doctor-risk-"));
  const memory = join(project, "memory");
  mkdirSync(memory);
  writeFileSync(join(project, "AGENTS.md"), "# Rules\n", "utf8");
  writeFileSync(join(memory, "summary.md"), "# Summary\npassword = abcdefghijklmnopqrstuvwxyz\n", "utf8");
  writeFileSync(
    join(memory, "impressions.jsonl"),
    `${JSON.stringify({
      schema_version: 1,
      id: "summary",
      scope: "project:test",
      title: "Summary",
      keywords: ["summary", "project", "constraints"],
      record_path: "memory/summary.md",
      updated: "2026-05-16",
      status: "active",
    })}\n`,
    "utf8",
  );
  writeFileSync(
    join(memory, "recall-feedback.jsonl"),
    `${JSON.stringify({
      schema_version: 1,
      query: "missing feedback route",
      matched_id: "does-not-exist",
      outcome: "helpful",
      created: "2026-05-16T00:00:00Z",
    })}\n`,
    "utf8",
  );

  const result = runCliJsonAllowFailure(["doctor"], project);
  const messages = result.diagnostics.map((item: { message: string }) => item.message);

  assert.equal(result.ok, false);
  assert.ok(messages.includes("Feedback matched_id does not resolve to an active impression"));
  assert.ok(messages.includes("Possible credential assignment in memory"));
});

test("unified CLI explain returns short protocol copy", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-explain-"));
  const result = runCliJson(["explain"], project);

  assert.ok(result.explanation.includes("3-file"));
  assert.ok(result.explanation.includes("AGENTS.md"));
});

test("bounded recall keeps UTF-8 decisions, conditions and source atomic at the stdout boundary", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-bounded-"));
  runCliJson(["init", "--project-id", "demo"], project);
  const path = "memory/decisions/settings.md";
  const text = "保留輸入法組字。";
  const condition = "只在組字結束後送出。\n保留換行與例外。";
  mkdirSync(join(project, "memory/decisions"));
  writeFileSync(join(project, path), [
    "---", "id: settings", "status: active", "scope: project:demo", "---",
    "# Settings", "## Decision", text, "  ## Conditions ##", condition, "## Rationale", "irrelevant details",
  ].join("\n"));
  const cue = { schema_version: 1, id: "a", scope: "project:demo", title: "Settings",
    keywords: ["settings"], record_path: path, updated: "2026-04-20" };
  writeFileSync(join(project, "memory/impressions.jsonl"), [
    cue, { ...cue, id: "b", record_path: "memory/./decisions/settings.md" },
  ].map(item => JSON.stringify(item)).join("\n"));
  const recall = (size: number) => execFileSync(process.execPath,
    [unifiedCli, "recall", "--max-bytes", String(size), "settings"], { cwd: project });
  const full = recall(2048);
  assert.deepEqual(JSON.parse(full.toString()), { incomplete: false, items: [
    { kind: "decision", scope: "project:demo", source: path, decision: text, conditions: { conditions: condition } },
  ] });
  assert.deepEqual(recall(full.length), full);
  const short = recall(full.length - 1);
  assert.ok(short.length <= full.length - 1);
  assert.deepEqual(JSON.parse(short.toString()), { incomplete: true, items: [] });
  const source = join(project, path);
  const original = readFileSync(source, "utf8");
  for (const ambiguous of [original.replace("scope: project:demo", ""), original + "\n## Scope\nsrc/billing/"]) {
    writeFileSync(source, ambiguous);
    assert.deepEqual(JSON.parse(recall(2048).toString()).items, [{ kind: "unresolved", source: path }]);
  }
});

test("project constraints apply without cue overlap and require verified project applicability", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-constraints-"));
  runCliJson(["init", "--project-id", "demo"], project);
  const summary = join(project, "memory/summary.md");
  const starterSummary = readFileSync(summary, "utf8");
  const header = "---\nid: summary\nstatus: active\nscope: project:demo\n---\n# Summary\n";
  const rule = "- Preserve both replicas.\n  Except while restoring the backup.";
  const section = "## Key constraints\n" + rule;
  writeFileSync(summary, header + section);
  const recall = (query: string, options: string[] = []) => runCliJson(["recall", ...options, query], project);
  assert.deepEqual(recall("unrelated").items, [{
    kind: "project_constraints", scope: "project:demo", source: "memory/summary.md", section: "key constraints", text: rule,
  }]);
  assert.deepEqual(recall("unrelated", ["--max-bytes", "32"]), { incomplete: true, items: [] });
  writeFileSync(summary, starterSummary.replace(/- Add constraints[^#]+/, rule + "\n\n"));
  assert.equal(recall("unrelated").items[0].text, rule);
  writeFileSync(summary, header + section + "\n## Scope\nOnly src/billing/");
  assert.deepEqual(recall("billing unrelated"), { incomplete: false, items: [] });
  writeFileSync(summary, header.replace("status: active", "status: archived") + section);
  assert.deepEqual(recall("project constraints"), { incomplete: false, items: [] });
});

test("legacy shared routes stay unresolved and inactive cues or targets cannot supply decisions", () => {
  const project = mkdtempSync(join(tmpdir(), "dejavu-routes-"));
  runCliJson(["init", "--project-id", "demo"], project);
  const memory = join(project, "memory");
  mkdirSync(join(memory, "decisions"));
  const header = "---\nid: policy\nstatus: active\nscope: project:demo\n---\n";
  const decision = "# Policy\n## Decision\nLegacy directive";
  writeFileSync(join(memory, "summary.md"), header + decision);
  const cue = { schema_version: 1, id: "one", scope: "project:demo", title: "Policy",
    keywords: ["policy"], record_path: "memory/summary.md", updated: "2026-04-20" };
  const routes = [cue, { ...cue, id: "two", title: "Misleading policy decision" }];
  for (const status of ["archived", "superseded"]) {
    const path = `memory/decisions/${status}.md`;
    writeFileSync(join(project, path), header.replace("status: active", "status: " + status) + decision);
    routes.push({ ...cue, id: status, record_path: path });
  }
  writeFileSync(join(memory, "impressions.jsonl"), [...routes,
    { ...cue, id: "expired-cue", status: "superseded", superseded_by: "one", record_path: "memory/absent.md" },
  ].map(item => JSON.stringify(item)).join("\n"));
  assert.deepEqual(runCliJson(["recall", "policy"], project), { incomplete: false,
    items: [{ kind: "unresolved", source: "memory/summary.md" }] });
  const scan = runJson(scanScript, ["--file", "memory/impressions.jsonl", "policy"], project);
  assert.deepEqual(scan.matches.map((match: { id: string }) => match.id), ["one", "two", "archived", "superseded"]);
  assert.equal(scan.level, "strong");
  assert.equal(scan.budget.detail_records_loaded, 0);
});
