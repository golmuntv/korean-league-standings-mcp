# Korean League Standings MCP Server

A [Model Context Protocol](https://modelcontextprotocol.io) server that gives an AI assistant the current standings of South Korea's seven professional leagues, with team names in English and Korean.

| League | Sport | League id |
|---|---|---|
| KBO League | Baseball | `kbo` |
| K League 1 | Football | `kleague1` |
| K League 2 | Football | `kleague2` |
| KBL | Basketball (men) | `kbl` |
| WKBL | Basketball (women) | `wkbl` |
| V-League Men | Volleyball | `vleague-men` |
| V-League Women | Volleyball | `vleague-women` |

The data comes from the free [GOLMUN TV standings API](https://thesportswave.net/developers). No API key, no sign-up, read-only.

## Tools

| Tool | What it does |
|---|---|
| `list_leagues` | Lists the seven leagues with their id, sport, season and last update time. |
| `get_standings` | Returns one league's table: rank, team, games played, wins, losses and the sport's own columns. |
| `find_team` | Finds a team by part of its English or Korean name and returns its rank and record. Searches every league unless you pass a league id. |

Questions it answers:

- "Who is top of the KBL right now?"
- "Show me the K League 1 table."
- "Where are the Doosan Bears in the KBO standings?"
- "흥국생명 지금 몇 위야?"

## Install

You need Node.js 18 or later. The server runs over stdio.

### Claude Desktop, Cursor, Windsurf and other clients with a JSON config

```json
{
  "mcpServers": {
    "korean-league-standings": {
      "command": "npx",
      "args": ["-y", "github:golmuntv/korean-league-standings-mcp"]
    }
  }
}
```

### Claude Code

```bash
claude mcp add korean-league-standings -- npx -y github:golmuntv/korean-league-standings-mcp
```

### One-file bundle (.mcpb)

Download `korean-league-standings-mcp-0.1.0.mcpb` from the [latest release](https://github.com/golmuntv/korean-league-standings-mcp/releases/latest) and open it with a client that installs MCP bundles, such as Claude Desktop. The bundle carries its own dependencies, so nothing is fetched from npm.

In the [MCP Registry](https://registry.modelcontextprotocol.io) the server is named `io.github.golmuntv/korean-league-standings-mcp`.

### From a clone

```bash
git clone https://github.com/golmuntv/korean-league-standings-mcp.git
cd korean-league-standings-mcp
npm install
node index.js
```

## Example output

`get_standings` with `league: "kbl"`:

```text
## KBL 2026-27 standings

Updated 2026-12-26T05:59:28Z (UTC).

### Regular season
| # | Team | P | W | L | Pct |
|---|---|---|---|---|---|
| 1 | Anyang Jung Kwan Jang Red Boosters (안양 정관장 레드부스터스) | 24 | 16 | 8 | 0.667 |
| 2 | Seoul Samsung Thunders (서울 삼성 썬더스) | 24 | 16 | 8 | 0.667 |
| 3 | Daegu KOGAS Pegasus (대구 한국가스공사 페가수스) | 22 | 12 | 10 | 0.545 |
...

Official table: https://kbl.or.kr/game/record/team
Data: GOLMUN TV (https://thesportswave.net/kbl-standings)
```

Each tool also returns the API's JSON as structured content, for clients that read it.

## Columns by sport

| Sport | Columns |
|---|---|
| Football | P, W, D, L, GF, GA, GD, Pts |
| Baseball | P, W, T (ties), L, Pct |
| Basketball | P, W, L, Pct |
| Volleyball | P, W, L, Pts (3/2/1/0 points per match) |

K League 1 returns three tables after the season splits: Final A, Final B and the regular season.

## How fresh is the data?

The API refreshes each table about every 30 minutes while a league is in season and once a day out of season. Every answer carries the `updated_at` time in UTC. The server caches each league for five minutes, as the API asks.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `STANDINGS_API_BASE` | `https://thesportswave.net/api/public/v1/standings` | API base URL, for a mirror or a test server. |

## Test

```bash
npm install
npm test
```

The test starts the server, lists its tools and calls each one against the live API.

## Data licence and attribution

The code in this repository is MIT licensed.

The data is free to use, commercially or not, on one condition: wherever you show it, keep a visible link to the GOLMUN TV standings page for that league. Every tool answer already ends with that line, for example `Data: GOLMUN TV (https://thesportswave.net/kbo-standings)`. Reselling the feed or re-serving it as your own API is not allowed. The full terms are in the [API documentation](https://thesportswave.net/developers#license).

The leagues (KBO, the Korea Professional Football League, KBL, WKBL and KOVO) remain the authoritative record. Each answer links the league's official table so the figures can be checked.

## Related

- [API documentation](https://thesportswave.net/developers): endpoints, fields and examples.
- [korean-league-standings](https://github.com/golmuntv/korean-league-standings): a dated CSV and JSON snapshot with a DOI, plus Python and R examples.
- Standings pages on GOLMUN TV: [KBO](https://thesportswave.net/kbo-standings), [K League](https://thesportswave.net/k-league-standings), [KBL and WKBL](https://thesportswave.net/kbl-standings), [V-League](https://thesportswave.net/v-league-standings).

Questions or a field you need: contact@thesportswave.net
