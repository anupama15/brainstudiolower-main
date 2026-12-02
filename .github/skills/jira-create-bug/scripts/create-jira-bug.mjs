#!/usr/bin/env node
/**
 * Jira bug creator — reads a bug-reports/*.md file and creates a Jira Bug ticket.
 * Usage: node .github/skills/jira-create-bug/scripts/create-jira-bug.mjs <path-to-bug-report.md>
 *
 * Reads credentials from .env.local in the workspace root:
 *   JIRA_BASE_URL   e.g. https://yourcompany.atlassian.net
 *   JIRA_EMAIL      e.g. you@company.com
 *   JIRA_API_TOKEN  your Atlassian API token
 */

import fs from "fs";
import path from "path";
import { createRequire } from "module";

// ── Load .env.local ────────────────────────────────────────────────────────────
const require = createRequire(import.meta.url);
const dotenv = require("dotenv");
const envPath = path.resolve(
  path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")),
  "../../../../.env.local"
);
if (fs.existsSync(envPath)) dotenv.config({ path: envPath });

const { JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN } = process.env;

if (!JIRA_BASE_URL || !JIRA_EMAIL || !JIRA_API_TOKEN) {
  console.error(
    "ERROR: Missing environment variables.\n" +
      "Set JIRA_BASE_URL, JIRA_EMAIL, and JIRA_API_TOKEN in .env.local before running."
  );
  process.exit(1);
}

const reportPath = process.argv[2];
if (!reportPath) {
  console.error(
    "Usage: node create-jira-bug.mjs <path-to-bug-report.md>\n" +
      "Example: node create-jira-bug.mjs bug-reports/my-bug-report.md"
  );
  process.exit(1);
}

const resolvedPath = path.resolve(reportPath);
if (!fs.existsSync(resolvedPath)) {
  console.error(`ERROR: File not found: ${resolvedPath}`);
  process.exit(1);
}

// ── Constants ─────────────────────────────────────────────────────────────────
const PROJECT_KEY = "S4R";
const ISSUE_TYPE = "Bug";
const AUTO_LABELS = ["qa-automation", "bug-report-skill"];

// S4R Jira uses custom priority names — map from bug report severity keywords
const PRIORITY_MAP = {
  "p1": "P1 - Blocker",
  "blocker": "P1 - Blocker",
  "p2": "P2 - Critical",
  "critical": "P2 - Critical",
  "p3": "P3 - Major",
  "major": "P3 - Major",
  "p4": "P4 - Normal",
  "normal": "P4 - Normal",
};

const DEFAULT_PRIORITY = "P4 - Normal";

const authHeader =
  "Basic " + Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString("base64");

// ── Parser ────────────────────────────────────────────────────────────────────

function parseReport(content) {
  const lines = content.split("\n");

  // Extract inline fields from the header block
  const field = (pattern) => {
    const match = content.match(pattern);
    return match ? match[1].trim() : null;
  };

  const title = field(/\*\*Title:\*\*\s*(.+)/);
  const severityRaw = field(/\*\*Severity:\*\*\s*(.+)/);
  const reportedBy = field(/\*\*Reported by:\*\*\s*(.+)/);
  const relatedTicket = field(/\*\*Related ticket:\*\*\s*(.+)/);
  const envLine = field(/\*\*Environment:\*\*\s*(.+)/);

  // Detect URL from the line after **Environment:**
  const envUrlMatch = content.match(/\*\*Environment:\*\*[^\n]*\n`(https?:\/\/[^`]+)`/);
  const envUrl = envUrlMatch ? envUrlMatch[1] : envLine;

  // Check if already filed
  if (relatedTicket && !relatedTicket.includes("new") && relatedTicket.match(/[A-Z]+-\d+/)) {
    const existing = relatedTicket.match(/[A-Z]+-\d+/)[0];
    console.log(`⚠  This report already has a Jira ticket: ${existing}`);
    console.log(`   ${JIRA_BASE_URL}/browse/${existing}`);
    console.log("   Run with --force to create a duplicate.");
    if (!process.argv.includes("--force")) process.exit(0);
  }

  // Map severity → Jira priority name
  const severityKey = (severityRaw || "").toLowerCase();
  let priority = DEFAULT_PRIORITY;
  for (const [key, val] of Object.entries(PRIORITY_MAP)) {
    if (severityKey.includes(key)) { priority = val; break; }
  }

  // Extract markdown sections
  const sections = extractSections(lines);

  return { title, severityRaw, priority, reportedBy, envUrl, relatedTicket, sections };
}

function extractSections(lines) {
  const sections = {};
  let current = null;
  const buffer = [];

  for (const line of lines) {
    const h2 = line.match(/^## (.+)/);
    if (h2) {
      if (current) sections[current] = buffer.splice(0).join("\n").trim();
      current = h2[1].trim();
    } else if (current) {
      buffer.push(line);
    }
  }
  if (current) sections[current] = buffer.join("\n").trim();
  return sections;
}

// ── Atlassian Document Format helpers ────────────────────────────────────────

function adfDoc(...content) {
  return { type: "doc", version: 1, content };
}

function adfHeading(text, level = 3) {
  return {
    type: "heading",
    attrs: { level },
    content: [{ type: "text", text }],
  };
}

function adfParagraph(text) {
  if (!text) return null;
  return {
    type: "paragraph",
    content: [{ type: "text", text }],
  };
}

function adfRule() {
  return { type: "rule" };
}

/** Convert a plain text block (possibly multi-line) into ADF paragraphs. */
function adfTextBlock(text) {
  if (!text) return [];
  return text
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((line) => ({
      type: "paragraph",
      content: [{ type: "text", text: line }],
    }));
}

/** Convert a numbered/bulleted list into ADF bulletList. */
function adfBulletList(text) {
  const items = text
    .split("\n")
    .map((l) => l.replace(/^[\d\-*]+\.?\s+/, "").trim())
    .filter(Boolean);

  if (!items.length) return null;
  return {
    type: "bulletList",
    content: items.map((item) => ({
      type: "listItem",
      content: [{ type: "paragraph", content: [{ type: "text", text: item }] }],
    })),
  };
}

function buildDescription({ sections, severityRaw, envUrl, reportedBy }) {
  const nodes = [];

  const addSection = (heading, sectionKey, asList = false) => {
    const text = sections[sectionKey];
    if (!text) return;
    nodes.push(adfHeading(heading));
    if (asList) {
      const list = adfBulletList(text);
      if (list) nodes.push(list);
    } else {
      nodes.push(...adfTextBlock(text));
    }
    nodes.push(adfRule());
  };

  // Meta block
  const metaLines = [];
  if (severityRaw) metaLines.push(`Severity: ${severityRaw}`);
  if (envUrl) metaLines.push(`Environment: ${envUrl}`);
  if (reportedBy) metaLines.push(`Reported by: ${reportedBy}`);
  if (metaLines.length) {
    nodes.push(...metaLines.map(adfParagraph).filter(Boolean));
    nodes.push(adfRule());
  }

  addSection("Steps to Reproduce", "Steps to Reproduce", true);
  addSection("Expected Result", "Expected Result");
  addSection("Actual Result", "Actual Result");
  addSection("Evidence", "Evidence");
  addSection("Additional Context", "Additional Context");
  addSection("Automation Assessment", "Automation Assessment");

  // Fallback: if no sections found, dump whatever text we have
  if (nodes.length === 0) {
    nodes.push(adfParagraph("(See attached bug report for full details.)"));
  }

  return adfDoc(...nodes);
}

// ── Jira API ──────────────────────────────────────────────────────────────────

async function createIssue(fields) {
  const url = `${JIRA_BASE_URL}/rest/api/3/issue`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Jira API error ${res.status}: ${body}`);
  }
  return res.json();
}

// ── Update bug report file ────────────────────────────────────────────────────

function updateReportWithTicket(filePath, ticketKey) {
  let content = fs.readFileSync(filePath, "utf8");

  // Replace the "Related ticket:" line
  content = content.replace(
    /\*\*Related ticket:\*\*\s*.+/,
    `**Related ticket:** [${ticketKey}](${JIRA_BASE_URL}/browse/${ticketKey})`
  );

  fs.writeFileSync(filePath, content, "utf8");
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`Reading bug report: ${resolvedPath}`);
  const content = fs.readFileSync(resolvedPath, "utf8");
  const { title, priority, severityRaw, reportedBy, envUrl, sections } = parseReport(content);

  if (!title) {
    console.error("ERROR: Could not find **Title:** in the bug report.");
    process.exit(1);
  }

  console.log(`\nTitle   : ${title}`);
  console.log(`Priority: ${priority} (from "${severityRaw}")`);
  console.log(`Env     : ${envUrl ?? "(not found)"}`);
  console.log(`Sections: ${Object.keys(sections).join(", ") || "(none)"}`);

  const description = buildDescription({ sections, severityRaw, envUrl, reportedBy });

  const fields = {
    project: { key: PROJECT_KEY },
    issuetype: { name: ISSUE_TYPE },
    summary: title,
    priority: { name: priority },
    description,
    labels: AUTO_LABELS,
    // Required S4R custom fields
    customfield_11428: { id: "11038" },      // Issue Found By → "Internal Users" (QA)
    customfield_12298: [{ id: "12217" }],    // Environment(s) Bug Found → "Dev/QA"
  };

  // Add environment field if URL found
  if (envUrl) {
    fields.environment = adfDoc(adfParagraph(envUrl));
  }

  console.log(`\nCreating Jira ${ISSUE_TYPE} in ${PROJECT_KEY}...`);
  const result = await createIssue(fields);

  const ticketKey = result.key;
  const ticketUrl = `${JIRA_BASE_URL}/browse/${ticketKey}`;

  console.log(`\n✓ Created: ${ticketKey}`);
  console.log(`  ${ticketUrl}`);

  // Patch the bug report file
  updateReportWithTicket(resolvedPath, ticketKey);
  console.log(`✓ Updated bug report: ${path.basename(resolvedPath)}`);
}

main().catch((err) => {
  console.error("ERROR:", err.message);
  process.exit(1);
});
