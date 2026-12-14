const { app, BrowserWindow, ipcMain, shell, safeStorage } = require("electron");
const path = require("path");
const fs = require("fs");
const https = require("https");
const { Client, Authenticator } = require("minecraft-launcher-core");

let win, launcher, loggedIn = false, authData = null, profileName = "";
let versionTypes = new Map();

const gameDir = path.join(app.getPath("appData"), ".fluxlauncher", "minecraft");
const authFile = path.join(app.getPath("userData"), "account.bin");

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}
function log(message) { send("log", String(message)); }

function saveAuth(data) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Windows не предоставил безопасное хранилище. Авторизация не сохранена.");
  }
  fs.mkdirSync(path.dirname(authFile), { recursive: true });
  fs.writeFileSync(authFile, safeStorage.encryptString(JSON.stringify(data)));
}
function restoreAuth() {
  try {
    if (!fs.existsSync(authFile) || !safeStorage.isEncryptionAvailable()) return;
    const data = JSON.parse(safeStorage.decryptString(fs.readFileSync(authFile)));
    if (data && data.access_token) {
      authData = data;
      loggedIn = true;
      profileName = data.profile?.name || data.name || "Игрок";
    }
  } catch {
    authData = null;
    loggedIn = false;
    profileName = "";
    log("Сохранённая авторизация недоступна. Подключи аккаунт ещё раз.");
  }
}
function createWindow() {
  win = new BrowserWindow({
    width: 1080, height: 760, minWidth: 850, minHeight: 650,
    backgroundColor: "#090c12", title: "FluxLauncher", autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, "index.html"));
}
function getJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return getJson(res.headers.location).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error("Сервер версий ответил: " + res.statusCode));
      }
      let body = "";
      res.setEncoding("utf8");
      res.on("data", chunk => body += chunk);
      res.on("end", () => {
        try { resolve(JSON.parse(body)); }
        catch { reject(new Error("Не удалось прочитать список версий Minecraft.")); }
      });
    }).on("error", reject);
  });
}

app.whenReady().then(() => { restoreAuth(); createWindow(); });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

ipcMain.handle("app:status", async () => ({ loggedIn, name: profileName }));

ipcMain.handle("versions:list", async () => {
  const manifest = await getJson("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json");
  const list = manifest.versions
    .filter(v => v.type === "release" || v.type === "snapshot")
    .map(v => ({ id: v.id, type: v.type, releaseTime: v.releaseTime }));
  versionTypes = new Map(list.map(v => [v.id, v.type]));
  return list;
});

ipcMain.handle("auth:login", async () => {
  try {
    log("Открываю официальную авторизацию Microsoft...");
    const data = await Authenticator.getAuth("");
    if (!data || !data.access_token) {
      throw new Error("Microsoft не вернул токен. Проверь аккаунт Minecraft: Java Edition.");
    }
    saveAuth(data);
    authData = data;
    loggedIn = true;
    profileName = data.profile?.name || data.name || "Игрок";
    log("Аккаунт подключён и сохранён на этом компьютере.");
    return { ok: true, name: profileName };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  }
});

ipcMain.handle("auth:logout", async () => {
  authData = null; loggedIn = false; profileName = "";
  try { if (fs.existsSync(authFile)) fs.unlinkSync(authFile); } catch {}
  return { ok: true };
});

ipcMain.handle("game:launch", async (_event, opts) => {
  if (!loggedIn || !authData) {
    return { ok: false, error: "Сначала подключи Minecraft-аккаунт. После первого входа FluxLauncher сохранит его." };
  }
  const version = String(opts?.version || "").trim();
  if (!/^[0-9A-Za-z._-]{1,40}$/.test(version)) {
    return { ok: false, error: "Выбрана некорректная версия." };
  }

  const maxRam = Math.max(2, Math.min(16, Number(opts?.ram) || 4));
  const width = Math.max(800, Math.min(3840, Number(opts?.width) || 1280));
  const height = Math.max(600, Math.min(2160, Number(opts?.height) || 720));
  const versionType = versionTypes.get(version) || "release";

  let javaVersion = 8;
  if (version.startsWith("1.20.5") || /^1\.(2[1-9]|[3-9]\d)\./.test(version)) javaVersion = 21;
  else if (/^1\.(18|19|20)\./.test(version)) javaVersion = 17;

  try {
    fs.mkdirSync(gameDir, { recursive: true });
    launcher = new Client();
    launcher.on("debug", e => log(e));
    launcher.on("data", e => log(e));
    launcher.on("progress", e => send("progress", e));
    launcher.on("arguments", () => log("Подготавливаю параметры запуска..."));
    launcher.on("close", e => {
      log("Minecraft завершил работу" + (e == null ? "." : " (код " + e + ")."));
      send("game:closed", e);
    });

    const options = {
      authorization: authData,
      root: gameDir,
      version: { number: version, type: versionType },
      memory: { max: maxRam + "G", min: "1G" },
      resolution: { width: String(width), height: String(height) },
      java: { version: javaVersion, type: "jre" }
    };
    log("Подготавливаю Minecraft " + version + ". При первом запуске будут загружены игровые файлы.");
    await launcher.launch(options);
    return { ok: true };
  } catch (e) {
    log("Ошибка запуска: " + (e.message || e));
    return { ok: false, error: e.message || String(e) };
  }
});

ipcMain.handle("app:openOfficial", async () => {
  await shell.openExternal("https://www.minecraft.net/download");
  return true;
});
