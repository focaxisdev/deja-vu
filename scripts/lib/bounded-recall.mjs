import { readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { rankImpressions } from "./cue-ranking.mjs";
import { parseFrontmatter, parseJsonl, parseRules, resolveRecordPath, validateImpressions } from "./memory-validation.mjs";

const decoder = new TextDecoder("utf-8", { fatal: true });
const read = (path) => decoder.decode(readFileSync(path));
const projectConstraintHeadings = new Set(["key constraints", "stable constraints", "project-wide constraints"]);
const summaryHeadings = new Set(["project identity", "current objective", "active priorities", "current decisions", "linked decisions", "open loops", "linked open loops", "safety boundary"]);
const applicabilityHeadings = new Set(["scope", "applicability", "applies to"]);
const conditionHeadings = new Set(["consequences", "constraints", "conditions", "exceptions"]);
const metadataKeys = new Set(["id", "title", "status", "scope", "updated", "date", "supersedes"]);
const detailLimit = 3;

// Recognize the protocol's flat Markdown records. Unknown structure can hold a
// qualifier, so leave it for inspection instead of guessing section boundaries.
function sectionsOf(text) {
  const sections = new Map();
  let current;
  let titleSeen = false;
  const introduction = [];
  for (const line of text.split(/\r?\n/)) {
    if (/^ {0,3}(?:`{3,}|~{3,}|=+\s*$|-+\s*$|#{3,6}(?:\s|$)|<[A-Za-z!/])/.test(line) || line.includes("<!--")) return null;
    if (/^ {0,3}#(?:\s|$)/.test(line)) {
      if (current || titleSeen) return null;
      titleSeen = true;
      continue;
    }
    const heading = /^ {0,3}##[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/.exec(line);
    if (heading) {
      const name = heading[1].toLowerCase();
      if (sections.has(name)) return null;
      current = [];
      sections.set(name, current);
    } else if (current) {
      current.push(line);
    } else {
      introduction.push(line);
    }
  }
  return {
    introduction: introduction.join("\n").trim(),
    sections: new Map([...sections].map(([name, lines]) => [name, lines.join("\n").trim()])),
  };
}

const frontmatterBlock = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const starter = sectionsOf(read(new URL("../../starter-kit/memory/summary.md", import.meta.url)).replace(frontmatterBlock, ""));

function readRecord(path, scope) {
  const text = read(path);
  const meta = parseFrontmatter(text);
  if (meta?.scope && meta.scope !== scope) throw new Error(`Record belongs to another project: ${path}`);
  if (meta?.superseded_by || (meta?.status && meta.status !== "active")) return { inactive: true };
  const header = frontmatterBlock.exec(text);
  if (!header || !meta.id || meta.scope !== scope || meta.status !== "active") return {};
  const keys = header[1].split(/\r?\n/).map(line => /^(\w+):/.exec(line)?.[1]);
  if (new Set(keys).size !== keys.length || keys.some(key => !metadataKeys.has(key))) return {};
  return sectionsOf(text.slice(header[0].length)) ?? {};
}

function projectConstraints({ introduction, sections }, source, scope) {
  if (!sections || (introduction && introduction !== starter.introduction)) return [];
  // A separate applicability section can narrow every constraint. The v0.4
  // index has no module/path selector against which to verify that scope.
  const units = [];
  for (const [name, body] of sections) {
    if (projectConstraintHeadings.has(name)) {
      if (body && body !== starter.sections.get(name)) {
        units.push({ kind: "project_constraints", scope, source, section: name, text: body });
      }
    } else if (!summaryHeadings.has(name)) return [];
  }
  return units;
}

function decisionUnit({ introduction, sections }, source, scope) {
  if (introduction || !sections?.get("decision")) return null;
  const conditions = {};
  for (const [name, body] of sections) {
    if (applicabilityHeadings.has(name)) {
      if (body !== scope) return null;
      conditions[name] = body;
    } else if (conditionHeadings.has(name)) conditions[name] = body;
    else if (!["date", "decision", "rationale", "related records"].includes(name)) return null;
  }
  return { kind: "decision", scope, source, decision: sections.get("decision"), conditions };
}

function pack(units, maxBytes, incomplete) {
  const result = { incomplete: false, items: [] };
  // Include the envelope, commas and final newline. 'false' reserves enough
  // room for either outcome, even if the last required unit cannot fit.
  let bytes = Buffer.byteLength(JSON.stringify(result) + "\n");
  if (maxBytes < bytes) throw new Error(`Incomplete recall: --max-bytes must be at least ${bytes} to report status`);
  for (const unit of units) {
    const size = Buffer.byteLength(JSON.stringify(unit)) + Number(result.items.length > 0);
    if (bytes + size > maxBytes) {
      incomplete = true;
      continue;
    }
    result.items.push(unit);
    bytes += size;
  }
  result.incomplete = incomplete;
  return JSON.stringify(result) + "\n";
}

function recall(memoryRoot, query, maxBytes) {
  const root = realpathSync(dirname(memoryRoot));
  const projectPath = (path) => realpathSync(resolveRecordPath(root, path));
  const memoryDir = basename(memoryRoot);
  const localRoot = projectPath(memoryDir);
  const memoryFile = (name) => {
    const path = projectPath(name);
    if (!path.startsWith(localRoot + sep) || !statSync(path).isFile()) {
      throw new Error("Recall sources must be files inside the memory directory");
    }
    return path;
  };
  const rules = read(projectPath("AGENTS.md"));
  const scopes = [...rules.matchAll(/^- Scope: `(project:[^\s:`]+)`\s*$/gm)];
  const scope = rules.includes("<!-- deja-vu:rules:") ? parseRules(rules)?.scope
    : scopes.length === 1 ? scopes[0][1] : undefined;
  if (!scope) throw new Error("Cannot establish project scope from AGENTS.md");

  const index = memoryFile(join(memoryDir, "impressions.jsonl"));
  const diagnostics = [];
  const entries = parseJsonl(index, diagnostics, "impression");
  validateImpressions(entries, diagnostics, index);
  if (diagnostics.length) throw new Error(`impressions.jsonl: ${diagnostics[0].message} (line ${diagnostics[0].line ?? "unknown"})`);
  if (entries.some(({record}) => record.scope !== scope)) throw new Error("Impressions belong to another project");

  const summaryPath = memoryFile(join(memoryDir, "summary.md"));
  const sourceOf = path => relative(root, path).split(sep).join("/");
  const summary = readRecord(summaryPath, scope);
  const required = projectConstraints(summary, sourceOf(summaryPath), scope);
  const decisions = [];
  const unresolved = [];
  const seen = new Set();
  let details = 0;
  let incomplete = false;
  const ranked = rankImpressions(entries.filter(({record}) => !record.superseded_by), query);
  for (const match of ranked) {
    if (match.score < 0.35) break;
    const path = memoryFile(match.record_path);
    if (!path.endsWith(".md")) {
      throw new Error("Recall route must target a Markdown file inside the memory directory");
    }
    if (seen.has(path)) continue;
    seen.add(path);
    const source = sourceOf(path);
    let record = summary;
    if (path !== summaryPath) {
      if (details === detailLimit) {
        incomplete = true;
        continue;
      }
      details++;
      record = readRecord(path, scope);
    }
    if (record.inactive) continue;
    const decision = path !== summaryPath && path.startsWith(resolve(localRoot, "decisions") + sep)
      && decisionUnit(record, source, scope);
    if (decision) decisions.push(decision);
    else unresolved.push({ kind: "unresolved", source });
  }
  return pack([...required, ...decisions, ...unresolved], maxBytes, incomplete);
}

export function recallCommand(args) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    cwd: { type: "string", default: "." }, "memory-root": { type: "string", default: "memory" },
    "max-bytes": { type: "string", default: "2048" }, json: { type: "boolean" },
  } });
  const query = positionals.join(" ").trim();
  if (!query) throw new Error('Usage: deja-vu recall [--max-bytes N] "task"');
  const bytes = Number(values["max-bytes"]);
  if (!/^\d+$/.test(values["max-bytes"]) || !Number.isSafeInteger(bytes)) throw new Error("--max-bytes requires an integer");
  process.stdout.write(recall(resolve(values.cwd, values["memory-root"]), query, bytes));
}
