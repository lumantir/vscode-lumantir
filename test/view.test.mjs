// Tests for the pure helpers in src/view.ts: status bar rotation, refresh clamp and webview HTML.
import test from "node:test";
import assert from "node:assert/strict";
import lumantir from "../out/lumantir.js";
import view from "../out/view.js";
import { KEY, startFake } from "./fake-server.mjs";

const { Lumantir, worldFrom } = lumantir;
const { statusText, statusItems, clampRefreshMinutes, escapeHtml, renderReportHtml, renderWorldHtml, renderErrorHtml, riskColor } = view;

async function fetchAll() {
  const s = await startFake();
  try {
    const lm = new Lumantir({ apiKey: KEY, baseUrl: s.url });
    const raw = await lm.call("estado_do_mundo");
    const world = worldFrom(raw);
    const briefing = await lm.briefing();
    const watch = await lm.watch("hormuz");
    const whatif = await lm.whatif("Hormuz strait closes");
    return { s, world, briefing, watch, whatif, calls: s.calls.length };
  } finally {
    await s.close();
  }
}

test("status text rotates through one cached answer without new requests", async () => {
  const { s, world, calls } = await fetchAll();
  const texts = Array.from({ length: 12 }, (_, i) => statusText(world, i));
  assert.equal(texts[0], "$(globe) Risk 3/5 · Food 7/10 · world");
  assert.equal(texts[1], "$(globe) Risk 3/5 · Sea traffic 6/10 · Red Sea");
  assert.equal(texts[3], "$(globe) Risk 3/5 · 3 months: more war (58%)");
  const n = statusItems(world).length;
  assert.equal(texts[n], texts[0]);
  assert.equal(s.calls.length, calls);
  for (const t of texts) assert.ok(!t.includes("SHOULD NEVER"));
});

test("status text with nothing yet", () => {
  assert.equal(statusText(null, 3), "$(globe) Lumantir");
});

test("refresh minutes are clamped to at least 15", () => {
  assert.equal(clampRefreshMinutes(5), 15);
  assert.equal(clampRefreshMinutes(30), 30);
  assert.equal(clampRefreshMinutes("45"), 45);
  assert.equal(clampRefreshMinutes(undefined), 30);
  assert.equal(clampRefreshMinutes(-1), 15);
});

test("escapeHtml", () => {
  assert.equal(escapeHtml(`<script>"x" & 'y'</script>`), "&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;");
  assert.equal(escapeHtml(null), "");
});

test("HTML pages are CSP-safe, escaped and never show the raw source field", async () => {
  const { world, briefing, watch, whatif } = await fetchAll();
  const nonce = "abc123";
  const pages = [
    renderWorldHtml(world, { nonce }),
    renderReportHtml(briefing, { nonce }),
    renderReportHtml(watch, { nonce }),
    renderReportHtml(whatif, { nonce }),
    renderErrorHtml("bad <thing>", { nonce }),
  ];
  for (const html of pages) {
    assert.ok(html.includes(`style-src 'nonce-${nonce}'`));
    assert.ok(html.includes("default-src 'none'"));
    assert.ok(!html.includes("<script"));
    assert.ok(!/ style="/.test(html), "no inline style attributes");
    assert.ok(html.includes("L U M A N T I R"));
    assert.ok(!html.includes("SHOULD NEVER"));
  }
  assert.ok(pages[1].includes("Hottest conflicts") && pages[1].includes("Alpha: more war in 3 months (64%)"));
  assert.ok(pages[2].includes("Locked · Sky"));
  assert.ok(pages[3].includes("full what-if simulation runs on lumantir.com"));
  assert.ok(pages[4].includes("bad &lt;thing&gt;"));
  const evil = { ...briefing, headline: `<img src=x onerror="alert(1)">` };
  const html = renderReportHtml(evil, { nonce });
  assert.ok(!html.includes("<img src=x") && html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"));
});

test("risk colors", () => {
  assert.equal(riskColor(1), "#3DD68C");
  assert.equal(riskColor(3), "#F0A019");
  assert.equal(riskColor(5), "#D8343A");
  assert.equal(riskColor(null), "#F0A019");
});

test("level lines use English names and never a raw unknown id", () => {
  const { levelLine } = view;
  assert.equal(levelLine({ id: "guerra", level: 10, label: "record", where: "mundo" }), "War 10/10 · world");
  assert.equal(levelLine({ id: "xyz_interno", level: 4, label: "calm", where: "" }), "Level 4/10 calm");
  assert.equal(levelLine({ id: "xyz_interno", level: 4, label: "calm", where: "Europe" }), "Europe 4/10 calm");
});
