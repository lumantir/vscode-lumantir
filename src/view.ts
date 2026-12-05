/**
 * Pure helpers for the extension: status bar text and webview HTML. No `vscode` import, so they are unit-testable.
 */
import { Level, Report, Section, World, arrow, KEY_URL, levelName, levelPlace } from "./lumantir";

export const LOGO_URL = "https://raw.githubusercontent.com/lumantir/claude-plugin/main/lumantir/.claude-plugin/icon.png";
export const LOGO_ORIGIN = "https://raw.githubusercontent.com";
export const ACCENT = "#F0A019";
export const RISK_COLORS = ["#3DD68C", "#A3D977", "#F0A019", "#F0761A", "#D8343A"];
export const MIN_REFRESH_MINUTES = 15;
export const DEFAULT_REFRESH_MINUTES = 30;
export const ROTATE_SECONDS = 8;

/** The refresh setting, clamped to at least 15 minutes. */
export function clampRefreshMinutes(value: unknown): number {
  const n = typeof value === "number" ? value : parseFloat(String(value));
  if (!Number.isFinite(n)) return DEFAULT_REFRESH_MINUTES;
  return Math.max(MIN_REFRESH_MINUTES, Math.round(n));
}

/** Color for a risk level from 1 to 5. */
export function riskColor(level: number | null | undefined): string {
  if (level === null || level === undefined || !Number.isFinite(level)) return ACCENT;
  return RISK_COLORS[Math.min(5, Math.max(1, Math.round(level))) - 1];
}

/** "Food 7/10 · world", or "Red Sea 6/10 above normal" when the level has no known English name. */
export function levelLine(l: Level): string {
  const name = levelName(l);
  const place = levelPlace(l);
  if (name) return `${name} ${l.level}/10${place ? ` · ${place}` : ""}`;
  return `${place || "Level"} ${l.level}/10${l.label ? ` ${l.label}` : ""}`;
}

/** The live numbers the status bar rotates through, all taken from one `now()` answer. */
export function statusItems(world: World): string[] {
  const items: string[] = [];
  for (const l of world.levels) {
    if (l.level === null || l.level === undefined) continue;
    items.push(levelLine(l));
  }
  if (world.warArrow || world.warChancePct !== null) {
    const pct = world.warChancePct !== null && world.warChancePct !== undefined ? ` (${world.warChancePct}%)` : "";
    items.push(`3 months: ${arrow(world.warArrow)}${pct}`);
  }
  for (const f of world.forecasts.slice(0, 2)) {
    if (f.chancePct === null || f.chancePct === undefined || !f.question) continue;
    const side = f.chancePct >= 50 ? `${f.chancePct}% yes` : `${100 - f.chancePct}% no`;
    items.push(`${shorten(f.question, 40)} ${side}`);
  }
  return items;
}

/** Status bar text for rotation step `tick`: "$(globe) Risk 3/5 · Food 7/10 · world". */
export function statusText(world: World | null, tick: number): string {
  if (!world) return "$(globe) Lumantir";
  const risk = world.riskLevel !== null && world.riskLevel !== undefined ? `Risk ${world.riskLevel}/${world.riskOf}` : "Lumantir";
  const items = statusItems(world);
  if (!items.length) return `$(globe) ${risk}`;
  const i = ((tick % items.length) + items.length) % items.length;
  return `$(globe) ${risk} · ${items[i]}`;
}

/** Tooltip for the status bar item. */
export function statusTooltip(world: World | null, note?: string): string {
  const lines: string[] = [];
  if (world) {
    if (world.riskLevel !== null) lines.push(`Lumantir · risk ${world.riskLevel} of ${world.riskOf} (${world.riskName})`);
    if (world.answer) lines.push(world.answer);
    if (world.updatedAt) lines.push(`Updated ${world.updatedAt}`);
  } else lines.push("Lumantir");
  if (note) lines.push(note);
  lines.push("Click for today's briefing.");
  return lines.join("\n");
}

function shorten(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + "…";
}

// ------------------------------------------------------------------------------------------------------------- HTML
const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escape text for HTML bodies and attribute values. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
}

export interface PageOptions {
  /** Random nonce for the inline stylesheet. */
  nonce: string;
}

function css(nonce: string): string {
  return `<style nonce="${escapeHtml(nonce)}">
:root{--bg:#0F0E0D;--s1:#1B1A17;--s2:#262420;--line:rgba(250,250,249,.10);--ink:#FAFAF9;--ink2:#D6D4CF;--ink3:#A6A39C;--ink4:#85827C;--accent:#F0A019;--live:#3DD68C;--alert:#D8343A}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--bg);color:var(--ink2)}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;font-size:14px;line-height:1.6;padding:40px 32px 56px}
main{max-width:760px;margin:0 auto}
header{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:32px}
.brand{display:flex;align-items:center;gap:12px}
.brand img{width:32px;height:32px;border-radius:8px}
.word{color:var(--accent);font-weight:600;letter-spacing:.32em;font-size:13px}
.live{color:var(--ink3);font-size:12px;display:flex;align-items:center;gap:6px;letter-spacing:.04em}
.live i{width:7px;height:7px;border-radius:50%;background:var(--live);display:inline-block;box-shadow:0 0 0 3px rgba(61,214,140,.15)}
.eyebrow{color:var(--ink4);font-size:11px;letter-spacing:.18em;text-transform:uppercase;margin:0 0 8px}
h1{color:var(--ink);font-size:24px;line-height:1.3;font-weight:600;margin:0 0 12px}
.lead{color:var(--ink2);font-size:15px;margin:0 0 28px}
.card{background:var(--s1);border:1px solid var(--line);border-radius:18px;padding:22px 24px;margin:0 0 16px}
.card h2{color:var(--accent);font-size:12px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;margin:0 0 10px}
.card p{margin:0 0 10px;color:var(--ink2)}
.card ul{list-style:none;margin:0;padding:0}
.card li{padding:8px 0;border-top:1px solid var(--line);color:var(--ink)}
.card li:first-child{border-top:0}
.locked{background:var(--s2)}
.locked p{color:var(--ink3)}
.badge{display:inline-flex;align-items:center;gap:10px;background:var(--s2);border:1px solid var(--line);border-radius:999px;padding:6px 14px 6px 8px;margin:0 0 20px;color:var(--ink)}
.dots{display:inline-flex;gap:4px}
.dots b{width:10px;height:10px;border-radius:50%;background:var(--s1);border:1px solid var(--line);display:inline-block}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin:0 0 16px}
${RISK_COLORS.map((c, i) => `.r${i + 1} .on{background:${c};border-color:${c}}.r${i + 1} strong{color:${c}}`).join("")}
.tile{background:var(--s1);border:1px solid var(--line);border-radius:18px;padding:16px 18px}
.tile .n{color:var(--ink);font-size:22px;font-weight:600}
.tile .n small{color:var(--ink4);font-size:12px;font-weight:400}
.tile .l{color:var(--ink3);font-size:12px}
.meta{color:var(--ink4);font-size:12px;margin-top:28px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.err{border-color:rgba(216,52,58,.45)}
.err h2{color:var(--alert)}
</style>`;
}

function page(opts: PageOptions, body: string, updatedAt: string | null): string {
  const csp = [
    "default-src 'none'",
    `style-src 'nonce-${escapeHtml(opts.nonce)}'`,
    `img-src ${LOGO_ORIGIN}`,
  ].join("; ");
  const meta = updatedAt ? `Updated ${escapeHtml(updatedAt)}` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lumantir</title>
${css(opts.nonce)}
</head>
<body>
<main>
<header>
  <div class="brand"><img src="${LOGO_URL}" alt=""><span class="word">L U M A N T I R</span></div>
  <div class="live"><i></i>live</div>
</header>
${body}
<div class="meta"><span>${meta}</span><span><a href="https://lumantir.com">lumantir.com</a></span></div>
</main>
</body>
</html>`;
}

function riskBadge(level: number | null, of: number, name: string): string {
  const lv = level !== null && Number.isFinite(level) ? Math.min(5, Math.max(1, Math.round(level))) : 0;
  const dots = Array.from({ length: of || 5 }, (_, i) => (i < lv ? '<b class="on"></b>' : "<b></b>")).join("");
  return `<div class="badge r${lv}"><span class="dots">${dots}</span><span>Risk <strong>${escapeHtml(level ?? "?")}/${escapeHtml(of)}</strong> ${escapeHtml(name)}</span></div>`;
}

function sectionCard(s: Section): string {
  const pts = s.points.length ? `<ul>${s.points.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>` : "";
  const text = s.text ? `<p>${escapeHtml(s.text)}</p>` : "";
  const lock = s.locked ? " locked" : "";
  return `<section class="card${lock}"><h2>${s.locked ? "Locked · " : ""}${escapeHtml(s.title)}</h2>${text}${pts}</section>`;
}

const KIND_LABEL: Record<Report["kind"], string> = {
  watch: "Watching",
  worry: "Should I worry about",
  whatif: "What if",
  briefing: "Today's briefing",
};

/** Webview HTML for a report (watch, worry, whatif, briefing). */
export function renderReportHtml(report: Report, opts: PageOptions): string {
  const eyebrow = report.kind === "briefing" ? `${KIND_LABEL.briefing} · ${report.subject}` : `${KIND_LABEL[report.kind]} · ${report.subject}`;
  const body = [
    `<p class="eyebrow">${escapeHtml(eyebrow)}</p>`,
    `<h1>${escapeHtml(report.headline)}</h1>`,
    ...report.sections.map(sectionCard),
  ].join("\n");
  return page(opts, body, report.updatedAt);
}

/** Webview HTML for `now()`. */
export function renderWorldHtml(world: World, opts: PageOptions): string {
  const tiles = world.levels
    .filter((l) => l.level !== null)
    .map(
      (l) =>
        `<div class="tile"><div class="n">${escapeHtml(l.level)}<small>/10</small></div><div class="l">${escapeHtml([levelName(l), levelPlace(l), l.label].filter((x) => x).join(" · "))}</div></div>`,
    )
    .join("");
  const cards: Section[] = [];
  if (world.watch.length) cards.push({ key: "watch", title: "What to watch", text: "", points: world.watch, locked: false });
  if (world.forecasts.length)
    cards.push({
      key: "forecasts",
      title: "The Oracle says",
      text: "",
      points: world.forecasts.map((f) => {
        const c = f.chancePct;
        const side = c === null ? "—" : c >= 50 ? `${c}% yes` : `${100 - c}% no`;
        return `${f.question} — ${side}${f.due ? ` (due ${f.due})` : ""}`;
      }),
      locked: false,
    });
  if (world.why.length) cards.push({ key: "why", title: "Why", text: "", points: world.why, locked: false });
  const body = [
    `<p class="eyebrow">The world now</p>`,
    riskBadge(world.riskLevel, world.riskOf, world.riskName),
    `<h1>${escapeHtml(world.title || world.answer)}</h1>`,
    `<p class="lead">${escapeHtml(world.title ? world.answer : world.summary)}</p>`,
    tiles ? `<div class="grid">${tiles}</div>` : "",
    ...cards.map(sectionCard),
  ].join("\n");
  return page(opts, body, world.updatedAt);
}

/** Webview HTML for an error, with a link to get a key when it helps. */
export function renderErrorHtml(message: string, opts: PageOptions): string {
  const link = message.includes(KEY_URL) ? "" : `<p><a href="${KEY_URL}">Get your key</a></p>`;
  const body = `<p class="eyebrow">Lumantir</p><section class="card err"><h2>Could not answer</h2><p>${escapeHtml(message)}</p>${link}</section>`;
  return page(opts, body, null);
}
