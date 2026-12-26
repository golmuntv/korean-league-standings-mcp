#!/usr/bin/env node
// MCP server for the GOLMUN TV public standings API: current league tables for South Korea's professional
// baseball, football, basketball and volleyball leagues. Read-only, no API key.
// API documentation: https://thesportswave.net/developers
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const VERSION = "0.1.0";
const API = (process.env.STANDINGS_API_BASE ?? "https://thesportswave.net/api/public/v1/standings").replace(/\/+$/, "");
const USER_AGENT = `korean-league-standings-mcp/${VERSION} (+https://github.com/golmuntv/korean-league-standings-mcp)`;
// The tables change at most every 30 minutes; the API asks clients to cache for a few minutes.
const CACHE_MS = 5 * 60 * 1000;

const LEAGUES = ["kbo", "kleague1", "kleague2", "kbl", "wkbl", "vleague-men", "vleague-women"];
const LEAGUE_HELP =
  "kbo (KBO League, baseball), kleague1 (K League 1, football), kleague2 (K League 2, football), " +
  "kbl (KBL, men's basketball), wkbl (WKBL, women's basketball), " +
  "vleague-men (V-League men, volleyball), vleague-women (V-League women, volleyball)";

/** @type {Map<string, { at: number, data: any }>} */
const cache = new Map();

async function getJson(path) {
  const url = `${API}${path}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const res = await fetch(url, { headers: { accept: "application/json", "user-agent": USER_AGENT }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`The standings API answered ${res.status} for ${url}`);
  const data = await res.json();
  cache.set(url, { at: Date.now(), data });
  return data;
}

// Columns in display order. A column is shown only when the league fills it (football has draws and goals,
// baseball ties and a winning percentage, volleyball points).
const COLUMNS = [
  ["played", "P"], ["won", "W"], ["drawn", "D"], ["ties", "T"], ["lost", "L"],
  ["goals_for", "GF"], ["goals_against", "GA"], ["goal_difference", "GD"], ["points", "Pts"], ["win_pct", "Pct"],
];

function tableText(table) {
  const rows = table.rows ?? [];
  const cols = COLUMNS.filter(([key]) => rows.some(r => r[key] !== null && r[key] !== undefined));
  const head = `| # | Team | ${cols.map(c => c[1]).join(" | ")} |`;
  const rule = `|---|---|${cols.map(() => "---").join("|")}|`;
  const body = rows.map(r => `| ${r.rank} | ${teamName(r)} | ${cols.map(([key]) => r[key] ?? "").join(" | ")} |`);
  return [table.stage ? `### ${table.stage}` : null, head, rule, ...body].filter(Boolean).join("\n");
}

const teamName = r => (r.team_ko && r.team_ko !== r.team ? `${r.team} (${r.team_ko})` : r.team);
const title = d => `${d.name}${d.season ? ` ${d.season}` : ""}`;
const credit = d => `Official table: ${d.source_url}\n${d.attribution_text ?? "Data: GOLMUN TV"} (${d.attribution_url})`;

function standingsText(d) {
  return [`## ${title(d)} standings`, `Updated ${d.updated_at} (UTC).`, ...(d.tables ?? []).map(tableText), credit(d)].join("\n\n");
}

const ok = (text, structuredContent) => ({ content: [{ type: "text", text }], ...(structuredContent ? { structuredContent } : {}) });
const fail = error => ({ content: [{ type: "text", text: `Could not read the standings: ${error instanceof Error ? error.message : String(error)}` }], isError: true });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };

const server = new McpServer(
  { name: "korean-league-standings", version: VERSION },
  {
    instructions:
      "Current standings for South Korea's professional leagues (KBO, K League 1 and 2, KBL, WKBL, V-League men and women) " +
      "from the GOLMUN TV public API. Team names come in English and Korean. When you show a table to the user, keep the " +
      "\"Data: GOLMUN TV\" line with its link: attribution is the API's only licence condition.",
  },
);

server.registerTool(
  "list_leagues",
  {
    title: "List Korean leagues",
    description: "List the seven South Korean professional leagues this server covers, with each league's id, sport, current season and the time its table was last updated.",
    annotations: readOnly,
  },
  async () => {
    try {
      const index = await getJson("");
      const lines = index.leagues.map(l => `- \`${l.league}\`: ${l.name}${l.name_ko && l.name_ko !== l.name ? ` (${l.name_ko})` : ""}, ${l.sport}, season ${l.season ?? "n/a"}, updated ${l.updated_at}. Table: ${l.attribution_url}`);
      return ok(["## Korean professional leagues", ...lines, `API documentation: ${index.docs}`].join("\n"), { leagues: index.leagues.map(({ tables, ...rest }) => rest) });
    } catch (e) { return fail(e); }
  },
);

server.registerTool(
  "get_standings",
  {
    title: "Get a league table",
    description: `Get the current standings of one South Korean professional league: rank, team (English and Korean name), games played, wins, losses and the sport's own columns (points and goals for football, winning percentage for baseball and basketball, points for volleyball). League ids: ${LEAGUE_HELP}.`,
    inputSchema: { league: z.enum(LEAGUES).describe(`League id. One of: ${LEAGUE_HELP}.`) },
    annotations: readOnly,
  },
  async ({ league }) => {
    try {
      const d = await getJson(`/${league}`);
      return ok(standingsText(d), d);
    } catch (e) { return fail(e); }
  },
);

server.registerTool(
  "find_team",
  {
    title: "Find a team's position",
    description: "Find a team in the Korean league tables by part of its English or Korean name (for example \"Doosan\", \"Ulsan\" or \"흥국생명\") and return its current rank and record. Searches all seven leagues unless a league id is given.",
    inputSchema: {
      name: z.string().min(2).describe("Part of the team's English or Korean name."),
      league: z.enum(LEAGUES).optional().describe(`Optional league id to search in. One of: ${LEAGUE_HELP}.`),
    },
    annotations: readOnly,
  },
  async ({ name, league }) => {
    try {
      const needle = name.trim().toLowerCase();
      const results = await Promise.allSettled((league ? [league] : LEAGUES).map(l => getJson(`/${l}`)));
      const read = results.filter(r => r.status === "fulfilled").map(r => r.value);
      if (!read.length) throw results[0].reason;
      const found = [];
      for (const d of read) for (const t of d.tables ?? []) for (const r of t.rows ?? []) {
        if (`${r.team} ${r.team_ko ?? ""}`.toLowerCase().includes(needle)) found.push({ d, t, r });
      }
      if (!found.length) return ok(`No team matching "${name}" in ${league ?? "the seven leagues"}. Use get_standings to see a league's team names.`);
      const blocks = found.map(({ d, t, r }) => {
        const record = COLUMNS.filter(([key]) => r[key] !== null && r[key] !== undefined).map(([key, label]) => `${label} ${r[key]}`).join(", ");
        return `**${teamName(r)}**: ${ordinal(r.rank)} of ${t.rows.length} in ${title(d)}${t.stage ? ` (${t.stage})` : ""}. ${record}.\nUpdated ${d.updated_at} (UTC). ${credit(d).replace("\n", " ")}`;
      });
      return ok(blocks.join("\n\n"), { matches: found.map(({ d, t, r }) => ({ league: d.league, league_name: d.name, season: d.season, stage: t.stage ?? null, teams: t.rows.length, updated_at: d.updated_at, attribution_url: d.attribution_url, ...r })) });
    } catch (e) { return fail(e); }
  },
);

function ordinal(n) {
  const tens = n % 100, ones = n % 10;
  return `${n}${tens >= 11 && tens <= 13 ? "th" : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th"}`;
}

await server.connect(new StdioServerTransport());
