<p align="center">
  <img src="https://raw.githubusercontent.com/lumantir/claude-plugin/main/lumantir/.claude-plugin/icon.png" width="88" alt="Lumantir">
</p>

<h1 align="center">L U M A N T I R</h1>
<p align="center"><b>The whole world, live, in your status bar.</b><br><sub>We compute the future.</sub></p>

<p align="center">
  <a href="https://lumantir.com/en/agente/"><img alt="Get your key" src="https://img.shields.io/badge/get%20your%20key-lumantir.com-F0A019?style=flat-square&labelColor=0F0E0D"></a>
  <img alt="VS Code" src="https://img.shields.io/badge/vs%20code-1.85%2B-FAFAF9?style=flat-square&labelColor=0F0E0D">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-85827C?style=flat-square&labelColor=0F0E0D">
</p>

```text
 ────────────────────────────────────────────────────────────── status bar ──
   ⊕ Risk 3/5 · Food 7/10 · world          (8 s later)  ⊕ Risk 3/5 · Sea traffic 6/10 · Red Sea
                                           (8 s later)  ⊕ Risk 3/5 · 3 months: more war (58%)
```

```text
╭─ Lumantir · Today's briefing ────────────────────────────────────── ● live ─╮
│  L U M A N T I R                                                            │
│                                                                             │
│  TODAY'S BRIEFING · 2026-12-05                                              │
│  Shipping slows near two straits                                            │
│                                                                             │
│  ┌ RISK 3/5 ─────────────────────────────────────────────────────────────┐  │
│  │ Risk 3 of 5: elevated. Shipping slows near two straits.               │  │
│  │ Food prices: level 7 of 10                                            │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│  ┌ HOTTEST CONFLICTS ────────────────────────────────────────────────────┐  │
│  │ Alpha: more war in 3 months (64%)                                     │  │
│  │ Beta: more war in 3 months (55%)                                      │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│  ┌ MARKETS, 1 MONTH ─────────────────────────────────────────────────────┐  │
│  │ Gold: up (62% up)                                                     │  │
│  │ Oil: down (57% not up)                                                │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│  ┌ WHAT TO WATCH ────────────────────────────────────────────────────────┐  │
│  │ Red Sea crossings                                                     │  │
│  │ Oil above its 3-month range                                           │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│  ┌ TRACK RECORD ─────────────────────────────────────────────────────────┐  │
│  │ 12 forecasts scored so far: the Oracle 0.180, the market 0.210.       │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  Updated 2026-12-05T09:00:00Z                                 lumantir.com  │
╰─────────────────────────────────────────────────────────────────────────────╯
```

<sub>Example screens from sample data. Your numbers are live.</sub>

## Install

1. Install **Lumantir** from the Extensions view (or `code --install-extension lumantir.vscode-lumantir`).
2. Run **Lumantir: Get a key** and copy your `lum_...` key from **[lumantir.com/en/agente](https://lumantir.com/en/agente/)**.
3. Run **Lumantir: Set API key** and paste it. The key is kept in the editor's secret storage, never in settings files.

## Commands

| Command | What you get |
|---|---|
| **Lumantir: Ask the world** | Pick one: **Now**, **Watch a region**, **Should I worry about…**, **What if…**, **Briefing**. The answer opens in a panel beside your code. |
| **Lumantir: Show briefing** | Today in 5 short answers: risk, hottest conflicts, markets, what to watch, the track record. Also opens when you click the status bar. |
| **Lumantir: Set API key** | Save your `lum_...` key. |
| **Lumantir: Get a key** | Opens [lumantir.com/en/agente](https://lumantir.com/en/agente/). |

Regions to try: `hormuz`, `black sea`, `taiwan`, `red sea`, `baltic`, `europe`.

Some sections (sky, sea, tension) come with the Agents plan. On other plans they show a locked card and the rest of the answer still works.

## Settings

| Setting | Default | What it does |
|---|---|---|
| `lumantir.refreshMinutes` | `30` | How often the status bar asks for fresh numbers (at least 15). The rotating numbers in between come from the same answer. |
| `lumantir.baseUrl` | `https://lumantir.com/mcp` | Advanced; only for local testing. |

## How it works

Every call goes to `https://lumantir.com/mcp` over HTTPS with your key. Nothing else is collected. Usage counts against your plan's daily requests (the entry plan allows 50 a day and 5 a minute), so the extension asks once per refresh, shares that answer across windows and reuses identical answers for 10 minutes.

## Development

```bash
npm install
npm test            # compiles with tsc, then runs node:test
npm run package     # builds the .vsix with @vscode/vsce
```

The tests run against a local fake server; no key needed. `src/lumantir.ts` is a small single-file client with no dependencies; `src/view.ts` holds the status bar and panel rendering, tested without the editor.

Package with `npx @vscode/vsce package` (the logo is in `images/icon.png`).

## License

MIT for this code. The answers belong to Lumantir and follow the [terms of use](https://lumantir.com/en/agente/#termos): personal or internal use, no resale, no model training.

---

<p align="center">
<a href="https://lumantir.com">lumantir.com</a> · <a href="https://x.com/Lumantir">X</a> · <a href="https://www.instagram.com/lumantirtech">Instagram</a> · <a href="https://www.youtube.com/@lumantir">YouTube</a>
</p>
