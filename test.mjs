// Smoke test: starts the server over stdio, lists its tools and calls each one against the live API.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "smoke-test", version: "0.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: ["index.js"] }));

let failed = 0;
const check = (label, pass, detail = "") => { console.log(`${pass ? "ok  " : "FAIL"} ${label}${detail ? `: ${detail}` : ""}`); if (!pass) failed++; };
const text = r => r.content.map(c => c.text).join("\n");

const { tools } = await client.listTools();
check("three tools", tools.length === 3, tools.map(t => t.name).join(", "));
check("all tools are read-only", tools.every(t => t.annotations?.readOnlyHint === true));

const leagues = await client.callTool({ name: "list_leagues", arguments: {} });
check("list_leagues", !leagues.isError && leagues.structuredContent.leagues.length === 7, `${leagues.structuredContent?.leagues?.length} leagues`);

for (const league of ["kbo", "kleague1", "kleague2", "kbl", "wkbl", "vleague-men", "vleague-women"]) {
  const r = await client.callTool({ name: "get_standings", arguments: { league } });
  const rows = r.structuredContent?.tables?.reduce((n, t) => n + t.rows.length, 0) ?? 0;
  check(`get_standings ${league}`, !r.isError && rows > 0 && text(r).includes("Data: GOLMUN TV"), `${rows} rows`);
}

const team = await client.callTool({ name: "find_team", arguments: { name: "seoul" } });
check("find_team seoul", !team.isError && team.structuredContent.matches.length > 0, `${team.structuredContent?.matches?.length} matches`);
const korean = await client.callTool({ name: "find_team", arguments: { name: "서울" } });
check("find_team 서울 (Korean)", !korean.isError && (korean.structuredContent?.matches?.length ?? 0) > 0);
const none = await client.callTool({ name: "find_team", arguments: { name: "zzzz-no-team" } });
check("find_team no match is not an error", !none.isError && text(none).startsWith("No team matching"));
const bad = await client.callTool({ name: "get_standings", arguments: { league: "nba" } }).catch(e => ({ isError: true, content: [{ text: String(e.message) }] }));
check("unknown league is rejected", bad.isError === true, text(bad).slice(0, 80).replace(/\s+/g, " "));

if (process.argv.includes("--show")) console.log(`\n${text(await client.callTool({ name: "get_standings", arguments: { league: "kbl" } }))}\n\n${text(team)}\n\n${text(leagues)}`);
await client.close();
process.exit(failed ? 1 : 0);
