import * as vscode from "vscode";
import { DEFAULT_URL, KEY_URL, Lumantir, LumantirError, RateLimitError, Report, World, worldFrom } from "./lumantir";
import {
  ACCENT,
  ROTATE_SECONDS,
  clampRefreshMinutes,
  renderErrorHtml,
  renderReportHtml,
  renderWorldHtml,
  statusText,
  statusTooltip,
} from "./view";

const SECRET_KEY = "lumantir.apiKey";
const STATE_WORLD = "lumantir.lastWorld";
const VERSION = "0.1.0";

interface StoredWorld {
  at: number;
  raw: Record<string, unknown>;
}

let status: vscode.StatusBarItem;
let panel: vscode.WebviewPanel | undefined;
let world: World | null = null;
let fetchedAt = 0;
let tick = 0;
let note: string | undefined;
let rotateTimer: ReturnType<typeof setInterval> | undefined;
let refreshTimer: ReturnType<typeof setInterval> | undefined;
let client: Lumantir | null = null;
let ctx: vscode.ExtensionContext;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  ctx = context;
  status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  status.name = "Lumantir";
  status.color = ACCENT;
  status.command = "lumantir.showBriefing";
  status.text = "$(globe) Lumantir";
  status.show();
  context.subscriptions.push(status);

  context.subscriptions.push(
    vscode.commands.registerCommand("lumantir.ask", askTheWorld),
    vscode.commands.registerCommand("lumantir.showBriefing", () => show("Today's briefing", (lm) => lm.briefing())),
    vscode.commands.registerCommand("lumantir.setApiKey", setApiKey),
    vscode.commands.registerCommand("lumantir.getKey", () => vscode.env.openExternal(vscode.Uri.parse(KEY_URL))),
    context.secrets.onDidChange((e) => {
      if (e.key === SECRET_KEY) void restart(true);
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("lumantir")) void restart(e.affectsConfiguration("lumantir.baseUrl"));
    }),
  );

  // Last answer from any window, so reloads and new windows do not spend requests.
  const stored = context.globalState.get<StoredWorld>(STATE_WORLD);
  if (stored && stored.raw) {
    world = worldFrom(stored.raw);
    fetchedAt = stored.at;
  }

  rotateTimer = setInterval(() => {
    tick++;
    render();
  }, ROTATE_SECONDS * 1000);
  context.subscriptions.push({ dispose: () => rotateTimer && clearInterval(rotateTimer) });
  context.subscriptions.push({ dispose: () => refreshTimer && clearInterval(refreshTimer) });

  await restart(false);
}

export function deactivate(): void {
  if (rotateTimer) clearInterval(rotateTimer);
  if (refreshTimer) clearInterval(refreshTimer);
}

function refreshMs(): number {
  return clampRefreshMinutes(vscode.workspace.getConfiguration("lumantir").get("refreshMinutes")) * 60_000;
}

async function getClient(): Promise<Lumantir | null> {
  if (client) return client;
  const key = await ctx.secrets.get(SECRET_KEY);
  if (!key) return null;
  const baseUrl = vscode.workspace.getConfiguration("lumantir").get<string>("baseUrl") || DEFAULT_URL;
  client = new Lumantir({ apiKey: key, baseUrl, cacheTtlMs: 10 * 60_000, userAgent: `vscode-lumantir/${VERSION}` });
  return client;
}

async function restart(dropAnswer: boolean): Promise<void> {
  client = null;
  if (dropAnswer) {
    world = null;
    fetchedAt = 0;
    await ctx.globalState.update(STATE_WORLD, undefined);
  }
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(() => void refresh(false), refreshMs());
  await refresh(false);
}

/** Fetch `now()` only when the last answer is older than the refresh interval. */
async function refresh(force: boolean): Promise<void> {
  const lm = await getClient();
  if (!lm) {
    note = "No key yet. Run “Lumantir: Set API key”.";
    status.command = "lumantir.setApiKey";
    render();
    return;
  }
  status.command = "lumantir.showBriefing";
  // Another window may have fetched since: adopt its answer instead of spending a request.
  const shared = ctx.globalState.get<StoredWorld>(STATE_WORLD);
  if (shared && shared.raw && shared.at > fetchedAt) {
    world = worldFrom(shared.raw);
    fetchedAt = shared.at;
  }
  if (!force && world && Date.now() - fetchedAt < refreshMs() - 5_000) {
    render();
    return;
  }
  try {
    const raw = await lm.call("estado_do_mundo");
    world = worldFrom(raw);
    fetchedAt = Date.now();
    note = undefined;
    await ctx.globalState.update(STATE_WORLD, { at: fetchedAt, raw } satisfies StoredWorld);
  } catch (e) {
    // Keep the last answer on screen; the next refresh tries again.
    note = e instanceof RateLimitError ? e.message : e instanceof Error ? e.message : String(e);
  }
  render();
}

function render(): void {
  status.text = statusText(world, tick);
  status.tooltip = statusTooltip(world, note);
}

async function setApiKey(): Promise<void> {
  const value = await vscode.window.showInputBox({
    title: "Lumantir API key",
    prompt: `Paste your lum_... key. Get one at ${KEY_URL}`,
    password: true,
    ignoreFocusOut: true,
    validateInput: (v) => (v.trim().startsWith("lum_") ? null : "Keys start with lum_"),
  });
  if (!value) return;
  await ctx.secrets.store(SECRET_KEY, value.trim());
  vscode.window.showInformationMessage("Lumantir key saved.");
}

type Choice = vscode.QuickPickItem & { id: "now" | "watch" | "worry" | "whatif" | "briefing" };

async function askTheWorld(): Promise<void> {
  const items: Choice[] = [
    { id: "now", label: "$(globe) Now", description: "The world right now: risk, headline, what to watch" },
    { id: "watch", label: "$(eye) Watch a region", description: "hormuz, black sea, taiwan, red sea, baltic…" },
    { id: "worry", label: "$(question) Should I worry about…", description: "Forecasts, markets and conflict on a topic" },
    { id: "whatif", label: "$(zap) What if…", description: "A strait, a port or a canal closes" },
    { id: "briefing", label: "$(book) Briefing", description: "Today in 5 short answers" },
  ];
  const pick = await vscode.window.showQuickPick(items, { title: "Lumantir: Ask the world", placeHolder: "What do you want to know?" });
  if (!pick) return;
  switch (pick.id) {
    case "now":
      return show("The world now", async (lm) => {
        const raw = await lm.call("estado_do_mundo");
        world = worldFrom(raw);
        fetchedAt = Date.now();
        await ctx.globalState.update(STATE_WORLD, { at: fetchedAt, raw } satisfies StoredWorld);
        render();
        return world;
      });
    case "briefing":
      return show("Today's briefing", (lm) => lm.briefing());
    case "watch": {
      const region = await ask("Watch a region", "hormuz, black sea, taiwan, red sea, baltic, europe…");
      if (region) await show(`Watching ${region}`, (lm) => lm.watch(region));
      return;
    }
    case "worry": {
      const topic = await ask("Should I worry about…", "oil, Taiwan, shipping, gold…");
      if (topic) await show(`Worry: ${topic}`, (lm) => lm.worry(topic));
      return;
    }
    case "whatif": {
      const shock = await ask("What if…", "Hormuz closes for 14 days");
      if (shock) await show(`What if: ${shock}`, (lm) => lm.whatif(shock));
      return;
    }
  }
}

async function ask(title: string, placeHolder: string): Promise<string | undefined> {
  const v = await vscode.window.showInputBox({ title: `Lumantir: ${title}`, placeHolder, ignoreFocusOut: true });
  return v && v.trim() ? v.trim() : undefined;
}

async function show(title: string, run: (lm: Lumantir) => Promise<Report | World>): Promise<void> {
  const lm = await getClient();
  if (!lm) {
    const choice = await vscode.window.showWarningMessage("Add your Lumantir key first.", "Set API key", "Get a key");
    if (choice === "Set API key") await vscode.commands.executeCommand("lumantir.setApiKey");
    if (choice === "Get a key") await vscode.commands.executeCommand("lumantir.getKey");
    return;
  }
  const nonce = makeNonce();
  let html: string;
  try {
    const result = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: "Lumantir…" },
      () => run(lm),
    );
    html = "kind" in result ? renderReportHtml(result, { nonce }) : renderWorldHtml(result, { nonce });
  } catch (e) {
    const msg = e instanceof LumantirError || e instanceof Error ? e.message : String(e);
    html = renderErrorHtml(msg, { nonce });
  }
  if (!panel) {
    panel = vscode.window.createWebviewPanel("lumantir", title, vscode.ViewColumn.Beside, {
      enableScripts: false,
      enableCommandUris: false,
      localResourceRoots: [],
    });
    panel.onDidDispose(() => (panel = undefined));
  }
  panel.title = `Lumantir · ${title}`;
  panel.webview.html = html;
  panel.reveal(vscode.ViewColumn.Beside, false);
}

function makeNonce(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  for (let i = 0; i < 32; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}
