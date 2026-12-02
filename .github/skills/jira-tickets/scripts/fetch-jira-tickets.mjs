#!/usr/bin/env node
/**
 * Jira ticket fetcher — uses Jira REST API v3
 * Usage: node .github/skills/jira-tickets/scripts/fetch-jira-tickets.mjs "<JQL_QUERY>" [maxResults]
 *
 * Reads credentials from .env.local in the workspace root:
 *   JIRA_BASE_URL   e.g. https://yourcompany.atlassian.net
 *   JIRA_EMAIL      e.g. you@company.com
 *   JIRA_API_TOKEN  your Atlassian API token
 */

import fs from "fs";
import path from "path";
import { createRequire } from "module";

// Load .env.local from workspace root (two levels up from this script)
const require = createRequire(import.meta.url);
const dotenv = require("dotenv");
const envPath = path.resolve(
  path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")),
  "../../../../.env.local"
);
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const { JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN } = process.env;

if (!JIRA_BASE_URL || !JIRA_EMAIL || !JIRA_API_TOKEN) {
  console.error(
    "ERROR: Missing environment variables.\n" +
      "Set JIRA_BASE_URL, JIRA_EMAIL, and JIRA_API_TOKEN before running."
  );
  process.exit(1);
}

const jql = process.argv[2];
if (!jql) {
  console.error(
    'Usage: node fetch-jira-tickets.mjs "<JQL_QUERY>" [maxResults]\n' +
      'Example: node fetch-jira-tickets.mjs "project=CC AND issuetype=Bug"'
  );
  process.exit(1);
}

const MAX_RESULTS = parseInt(process.argv[3] ?? "100", 10);
const OUTPUT_DIR = path.resolve("jira-export");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "tickets.json");

const FIELDS = [
  "summary",
  "status",
  "resolution",
  "resolutiondate",
  "priority",
  "issuetype",
  "description",
  "labels",
  "assignee",
  "reporter",
  "created",
  "updated",
  "duedate",
  "comment",
  "issuelinks",
  "subtasks",
  "parent",
  "fixVersions",
  "versions",         // affected versions
  "components",
  "environment",
  "timetracking",
  "customfield_10016", // story points (classic)
  "customfield_10028", // story point estimate (next-gen)
  "customfield_10014", // epic link (classic)
  "customfield_10008", // epic name
  "sprint",
  "customfield_10020", // sprint (alternate field name used by some Jira instances)
].join(",");

const authHeader =
  "Basic " +
  Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString("base64");

async function fetchPage(nextPageToken) {
  const url = `${JIRA_BASE_URL}/rest/api/3/search/jql`;

  const body = {
    jql,
    fields: FIELDS.split(","),
    maxResults: MAX_RESULTS,
  };
  if (nextPageToken) body.nextPageToken = nextPageToken;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Jira API error ${res.status}: ${body}`);
  }

  return res.json();
}

function extractText(node) {
  if (!node) return "";
  if (typeof node === "string") return node;

  const type = node.type;
  const content = node.content ?? [];

  // Leaf nodes
  if (type === "text") return node.text ?? "";
  if (type === "hardBreak") return "\n";
  if (type === "emoji") return node.attrs?.shortName ?? "";
  if (content.length === 0) return "";

  switch (type) {
    case "doc":
      return content.map(extractText).join("").trim();
    case "paragraph":
      return content.map(extractText).join("") + "\n";
    case "heading":
      return "\n" + content.map(extractText).join("") + "\n";
    case "bulletList":
      return content.map((item) =>
        "- " + (item.content ?? []).map(extractText).join("").trim() + "\n"
      ).join("");
    case "orderedList":
      return content.map((item, i) =>
        `${i + 1}. ` + (item.content ?? []).map(extractText).join("").trim() + "\n"
      ).join("");
    case "listItem":
      return content.map(extractText).join("").trim() + "\n";
    case "blockquote":
    case "codeBlock":
    case "panel":
    case "expand":
    case "nestedExpand":
      return content.map(extractText).join("") + "\n";
    case "table":
      return content.map(extractText).join("\n") + "\n";
    case "tableRow":
      return content.map(extractText).join(" | ");
    case "tableCell":
    case "tableHeader":
      return content.map(extractText).join("").trim();
    case "mediaSingle":
    case "mediaGroup":
    case "media":
      return "";
    default:
      return content.map(extractText).join("");
  }
}

function toLines(text) {
  return text.split("\n");
}

function mapComments(commentField) {
  if (!commentField) return [];
  const comments = commentField.comments ?? [];
  return comments.map((c) => ({
    author: c.author?.displayName ?? "Unknown",
    created: c.created ?? "",
    body: toLines(extractText(c.body)),
  }));
}

function mapIssue(issue) {
  const f = issue.fields;
  return {
    key: issue.key,
    url: `${JIRA_BASE_URL}/browse/${issue.key}`,
    // ── Core identity ─────────────────────────────────────────────────────
    summary: f.summary ?? "",
    issuetype: f.issuetype?.name ?? "",
    status: f.status?.name ?? "",
    resolution: f.resolution?.name ?? null,
    resolutionDate: f.resolutiondate ?? null,
    priority: f.priority?.name ?? "",
    // ── People ────────────────────────────────────────────────────────────
    assignee: f.assignee?.displayName ?? "Unassigned",
    reporter: f.reporter?.displayName ?? "",
    // ── Dates ─────────────────────────────────────────────────────────────
    created: f.created ?? "",
    updated: f.updated ?? "",
    dueDate: f.duedate ?? null,
    // ── Classification ────────────────────────────────────────────────────
    labels: f.labels ?? [],
    components: (f.components ?? []).map((c) => c.name),
    fixVersions: (f.fixVersions ?? []).map((v) => v.name),
    affectedVersions: (f.versions ?? []).map((v) => v.name),
    // ── Content ───────────────────────────────────────────────────────────
    description: toLines(extractText(f.description)),
    environment: extractText(f.environment),
    // ── Sizing / planning ─────────────────────────────────────────────────
    storyPoints: f.customfield_10016 ?? f.customfield_10028 ?? null,
    epicLink: f.customfield_10014 ?? null,
    epicName: f.customfield_10008 ?? null,
    timeTracking: f.timetracking
      ? {
          originalEstimate: f.timetracking.originalEstimate ?? null,
          remainingEstimate: f.timetracking.remainingEstimate ?? null,
          timeSpent: f.timetracking.timeSpent ?? null,
        }
      : null,
    // ── Relations ─────────────────────────────────────────────────────────
    parent: f.parent ? { key: f.parent.key, summary: f.parent.fields?.summary ?? "" } : null,
    subtasks: (f.subtasks ?? []).map((s) => ({ key: s.key, summary: s.fields?.summary ?? "", status: s.fields?.status?.name ?? "" })),
    linkedIssues: (f.issuelinks ?? []).map((l) => ({
      type: l.type?.name ?? "",
      direction: l.inwardIssue ? "inward" : "outward",
      key: (l.inwardIssue ?? l.outwardIssue)?.key ?? "",
      summary: (l.inwardIssue ?? l.outwardIssue)?.fields?.summary ?? "",
      status: (l.inwardIssue ?? l.outwardIssue)?.fields?.status?.name ?? "",
    })),
    // ── Sprint ────────────────────────────────────────────────────────────
    sprint: extractSprint(f.sprint ?? f.customfield_10020),
    // ── Comments ──────────────────────────────────────────────────────────
    comments: mapComments(f.comment),
  };
}

function extractSprint(sprintField) {
  if (!sprintField) return null;
  // API v3 returns sprint as array or single object
  const sprint = Array.isArray(sprintField)
    ? sprintField.find((s) => s.state === "active") ?? sprintField[sprintField.length - 1]
    : sprintField;
  if (!sprint) return null;
  return {
    id: sprint.id,
    name: sprint.name,
    state: sprint.state,
    startDate: sprint.startDate ?? null,
    endDate: sprint.endDate ?? null,
  };
}

async function main() {
  console.log(`Fetching Jira tickets...\nJQL: ${jql}`);

  let allIssues = [];
  let nextPageToken = null;

  do {
    const data = await fetchPage(nextPageToken);

    const issues = data.issues ?? [];
    if (issues.length === 0) break;

    const mapped = issues.map(mapIssue);
    allIssues = allIssues.concat(mapped);
    console.log(`  Fetched ${allIssues.length} tickets...`);

    nextPageToken = data.nextPageToken ?? null;
    if (!nextPageToken || data.isLast) break;
  } while (allIssues.length < MAX_RESULTS);

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Sort: current user's tickets first, then the rest
  const currentUser = (process.env.JIRA_EMAIL ?? "").split("@")[0].toLowerCase();
  allIssues.sort((a, b) => {
    const aIsMine = (a.assignee ?? "").toLowerCase().includes(currentUser) ? 0 : 1;
    const bIsMine = (b.assignee ?? "").toLowerCase().includes(currentUser) ? 0 : 1;
    return aIsMine - bIsMine;
  });

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(allIssues, null, 2), "utf8");
  console.log(`\nSaved ${allIssues.length} tickets to ${OUTPUT_FILE}`);
}

main().catch((err) => {
  console.error("Failed:", err.message);
  process.exit(1);
});
