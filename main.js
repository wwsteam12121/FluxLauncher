const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const https = require("https");
const { Client, Authenticator } = require("minecraft-launcher-core");

let win;
let launcher;
let loggedIn = false;
let authData = null;
const gameDir = path.join(app.getPath("appData"), ".fluxlauncher", "minecraft");

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}
function createWindow() {
  win = new BrowserWindow({
    width: 1100, height: 780, minWidth: 800, minHeight: 650,
    backgroundColor: "#090d13",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, "index.html"));
}
function getJson(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error("Слишком много перенаправлений."));
    https.get(url, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return getJson(res.headers.location, redirects + 1).then(resolve, reject);
      }
      let body = "";
      res.setEncoding("utf8");
      res.on("data", chunk => body += chunk);
      res.on("end", () => {
        if (res.statusCode !== 200) return reject(new Error(`Ошибка загрузки списка версий: HTTP ${res.statusCode}`));
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    }).on("error", reject);
  });
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

ipcMain.handle("versions:list", async () => {
  const manifest = await getJson("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json");
  return manifest.versions
    .filter(v => v.type === "release" || v.type === "snapshot")
    .map(v => ({ id: v.id, type: v.type, releaseTime: v.releaseTime }))
    .slice(0, 300);
});

ipcMain.handle("auth:login", async () => {
  try {
    send("log", "Запускаю официальную авторизацию Microsoft...");
    authData = await Authenticator.getAuth("");
    if (!authData || !authData.access_token) throw new Error("Microsoft не вернул данные авторизации.");
    loggedIn = true;
    const profile = authData.profile || {};
    const name = profile.name || authData.name || "Игрок";
    send("log", `Вход выполнен: ${name}`);
    return { ok: true, name };
  } catch (e) {
    loggedIn = false;
    authData = null;
    return { ok: false, error: e.message || String(e) };
  }
});

ipcMain.handle("game:launch", async (_event, opts) => {
  if (!loggedIn || !authData) return { ok: false, error: "Сначала подключи Microsoft-аккаунт с Minecraft: Java Edition." };
  const version = String(opts?.version || "").trim();
  if (!/^[0-9A-Za-z._-]{1,40}$/.test(version)) return { ok: false, error: "Некорректная версия игры." };
  const maxRam = Math.max(2, Math.min(16, Number(opts?.ram) || 4));
  const width = Math.max(800, Math.min(3840, Number(opts?.width) || 1280));
  const height = Math.max(600, Math.min(2160, Number(opts?.height) || 720));
  try {
    fs.mkdirSync(gameDir, { recursive: true });
    launcher = new Client();
    launcher.on("debug", e => send("log", String(e)));
    launcher.on("data", e => send("log", String(e)));
    launcher.on("progress", e => send("progress", e));
    launcher.on("close", e => send("log", `Minecraft завершил работу (${e ?? "без кода"}).`));
    const options = {
      authorization: authData,
      root: gameDir,
      version: { number: version, type: "release" },
      memory: { max: `${maxRam}G`, min: "1G" },
      resolution: { width: String(width), height: String(height) },
      java: { version: 17, type: "jre" }
    };
    send("log", `Подготавливаю Minecraft ${version}. При первом запуске загрузка может занять время...`);
    await launcher.launch(options);
    return { ok: true };
  } catch (e) {
    send("log", `Ошибка запуска: ${e.message || e}`);
    return { ok: false, error: e.message || String(e) };
  }
});

ipcMain.handle("app:openOfficial", async () => {
  await shell.openExternal("https://www.minecraft.net/download");
  return true;
});
