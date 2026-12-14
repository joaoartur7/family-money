/*
 * App de computador do PrósperaSystem (Windows e Mac).
 *
 * É uma janela própria que abre o site. Assim o app está sempre atualizado:
 * cada deploy do site já vale aqui, sem baixar uma versão nova. O endereço
 * fica em config.json (a variável PROSPERA_URL troca o endereço nos testes).
 */
const { app, BrowserWindow, Menu, clipboard, nativeTheme, screen, session, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const config = require("./config.json");

const NAME = "PrósperaSystem";
// Pasta dos dados do app (login, tamanho da janela): a mesma de antes da troca
// do nome, para quem atualizar o app continuar conectado.
app.setPath("userData", path.join(app.getPath("appData"), "Prospéra System"));
const APP_URL = new URL(process.env.PROSPERA_URL || config.url);
const APP_ORIGIN = APP_URL.origin;
const START_URL = new URL("/dashboard", APP_URL).toString();
// Pagamento (Stripe Checkout) e portal de assinatura abrem dentro do app.
const IN_APP_HOSTS = new Set(["checkout.stripe.com", "billing.stripe.com"]);
const isMac = process.platform === "darwin";

/** Endereços que abrem na janela do app; o resto vai para o navegador. */
function opensInApp(url) {
  try {
    const u = new URL(url);
    return u.origin === APP_ORIGIN || (u.protocol === "https:" && IN_APP_HOSTS.has(u.hostname));
  } catch {
    return false;
  }
}

function openExternal(url) {
  try {
    const u = new URL(url);
    if (["https:", "http:", "mailto:"].includes(u.protocol)) shell.openExternal(u.toString());
  } catch {
    // endereço inválido: ignora
  }
}

/* ---------- Tamanho e posição da janela (lembrados entre aberturas) ---------- */

const statePath = () => path.join(app.getPath("userData"), "window-state.json");

function loadWindowState() {
  try {
    const s = JSON.parse(fs.readFileSync(statePath(), "utf8"));
    if (![s.x, s.y, s.width, s.height].every(Number.isFinite)) return null;
    // Ignora posições fora das telas atuais (ex.: monitor desconectado).
    const area = screen.getDisplayMatching(s).workArea;
    const visible =
      s.x + 120 > area.x && s.y + 40 > area.y && s.x < area.x + area.width - 120 && s.y < area.y + area.height - 40;
    return visible ? s : { width: s.width, height: s.height, maximized: s.maximized };
  } catch {
    return null;
  }
}

function saveWindowState(win) {
  try {
    fs.writeFileSync(statePath(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() }));
  } catch {
    // sem permissão de escrita: só não lembra a posição
  }
}

/* ---------- Segurança e navegação (vale para todas as janelas) ---------- */

function secureContents(contents) {
  // Links para outros sites abrem no navegador padrão.
  contents.on("will-navigate", (event, url) => {
    if (opensInApp(url)) return;
    event.preventDefault();
    openExternal(url);
  });
  contents.on("will-redirect", (event, url) => {
    if (opensInApp(url)) return;
    event.preventDefault();
    openExternal(url);
  });
  contents.setWindowOpenHandler(({ url }) => {
    if (opensInApp(url)) {
      return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, width: 1100, height: 760 } };
    }
    openExternal(url);
    return { action: "deny" };
  });
  contents.on("context-menu", (_event, params) => showContextMenu(contents, params));
}

function showContextMenu(contents, params) {
  const items = [];
  for (const suggestion of params.dictionarySuggestions.slice(0, 4)) {
    items.push({ label: suggestion, click: () => contents.replaceMisspelling(suggestion) });
  }
  if (params.misspelledWord) {
    items.push(
      {
        label: "Adicionar ao dicionário",
        click: () => contents.session.addWordToSpellCheckerDictionary(params.misspelledWord),
      },
      { type: "separator" },
    );
  }
  if (params.isEditable) {
    items.push(
      { role: "cut", label: "Recortar", enabled: params.editFlags.canCut },
      { role: "copy", label: "Copiar", enabled: params.editFlags.canCopy },
      { role: "paste", label: "Colar", enabled: params.editFlags.canPaste },
      { type: "separator" },
      { role: "selectAll", label: "Selecionar tudo" },
    );
  } else if (params.selectionText.trim()) {
    items.push({ role: "copy", label: "Copiar" });
  }
  if (/^https?:/.test(params.linkURL)) {
    if (items.length) items.push({ type: "separator" });
    items.push({ label: "Copiar endereço do link", click: () => clipboard.writeText(params.linkURL) });
  }
  if (items.length) Menu.buildFromTemplate(items).popup();
}

/* ---------- Menu ---------- */

function go(direction) {
  const contents = BrowserWindow.getFocusedWindow()?.webContents;
  const history = contents?.navigationHistory;
  if (!history) return;
  if (direction < 0 && history.canGoBack()) history.goBack();
  if (direction > 0 && history.canGoForward()) history.goForward();
}

function buildMenu() {
  const template = [
    ...(isMac
      ? [
          {
            label: NAME,
            submenu: [
              { role: "about", label: `Sobre o ${NAME}` },
              { type: "separator" },
              { role: "hide", label: `Ocultar ${NAME}` },
              { role: "hideOthers", label: "Ocultar outros" },
              { role: "unhide", label: "Mostrar tudo" },
              { type: "separator" },
              { role: "quit", label: `Sair do ${NAME}` },
            ],
          },
        ]
      : [{ label: "Arquivo", submenu: [{ role: "quit", label: "Sair" }] }]),
    {
      label: "Editar",
      submenu: [
        { role: "undo", label: "Desfazer" },
        { role: "redo", label: "Refazer" },
        { type: "separator" },
        { role: "cut", label: "Recortar" },
        { role: "copy", label: "Copiar" },
        { role: "paste", label: "Colar" },
        { role: "selectAll", label: "Selecionar tudo" },
      ],
    },
    {
      label: "Ver",
      submenu: [
        { label: "Voltar", accelerator: isMac ? "Cmd+[" : "Alt+Left", click: () => go(-1) },
        { label: "Avançar", accelerator: isMac ? "Cmd+]" : "Alt+Right", click: () => go(1) },
        { role: "reload", label: "Recarregar" },
        { type: "separator" },
        { role: "resetZoom", label: "Tamanho original" },
        { role: "zoomIn", label: "Aumentar" },
        { role: "zoomOut", label: "Diminuir" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Tela cheia" },
      ],
    },
    {
      label: "Janela",
      submenu: [
        { role: "minimize", label: "Minimizar" },
        ...(isMac
          ? [{ role: "zoom", label: "Zoom" }, { type: "separator" }, { role: "front", label: "Trazer tudo para a frente" }]
          : [{ role: "close", label: "Fechar" }]),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- Janela principal ---------- */

let mainWindow = null;

function createWindow() {
  const state = loadWindowState();
  const win = new BrowserWindow({
    title: NAME,
    width: state?.width ?? 1280,
    height: state?.height ?? 820,
    ...(Number.isFinite(state?.x) ? { x: state.x, y: state.y } : {}),
    minWidth: 380,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0b0b0d" : "#f6f6f7",
    icon: path.join(__dirname, "assets", "icon.png"),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true },
  });
  if (state?.maximized) win.maximize();

  let shown = false;
  const show = () => {
    if (shown || win.isDestroyed()) return;
    shown = true;
    win.show();
  };
  win.once("ready-to-show", show);
  // Internet lenta: mostra a janela mesmo antes de a página terminar de abrir.
  setTimeout(show, 2500);

  // Sem internet ou site fora do ar: mostra a página local "Sem conexão".
  win.webContents.on("did-fail-load", (_event, code, _description, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* navegação cancelada */ || url.startsWith("file:")) return;
    win.loadFile(path.join(__dirname, "offline.html"), { query: { url: opensInApp(url) ? url : START_URL } });
  });

  win.on("close", () => saveWindowState(win));
  win.on("closed", () => {
    if (mainWindow === win) mainWindow = null;
  });

  win.loadURL(START_URL);
  return win;
}

/* ---------- Ciclo de vida ---------- */

if (!app.requestSingleInstanceLock()) {
  // Já está aberto: traz a janela existente para a frente.
  app.quit();
} else {
  app.setName(NAME);
  if (process.platform === "win32") app.setAppUserModelId("app.prosperasystem.desktop");

  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.on("web-contents-created", (_event, contents) => secureContents(contents));

  app.whenReady().then(() => {
    const ses = session.defaultSession;
    // Identifica o app para o site (ex.: não sugerir "Instalar o app" aqui dentro).
    ses.setUserAgent(`${ses.getUserAgent()} ProsperaSystemDesktop/${app.getVersion()}`);
    // Só o necessário: copiar para a área de transferência e tela cheia.
    const allowed = new Set(["clipboard-sanitized-write", "fullscreen"]);
    ses.setPermissionRequestHandler((_contents, permission, callback) => callback(allowed.has(permission)));
    ses.setPermissionCheckHandler((_contents, permission) => allowed.has(permission));
    if (!isMac) ses.setSpellCheckerLanguages(["pt-BR"]);

    app.setAboutPanelOptions({
      applicationName: NAME,
      applicationVersion: app.getVersion(),
      copyright: "© João Artur Melo",
      website: APP_ORIGIN,
    });

    buildMenu();
    mainWindow = createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (!isMac) app.quit();
  });
}
