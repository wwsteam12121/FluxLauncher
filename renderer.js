const $ = id => document.getElementById(id);
let versions = [], logged = false, busy = false;

function log(message) {
  const box = $("logs");
  const line = document.createElement("div");
  line.textContent = "[" + new Date().toLocaleTimeString() + "] " + String(message);
  box.appendChild(line);
  box.scrollTop = box.scrollHeight;
}
function setState(value) { $("state").textContent = value; }
function setBusy(value) {
  busy = value;
  $("play").disabled = value || !logged || !$("version").value;
  $("login").disabled = value;
}
function renderVersions(filter = "") {
  const select = $("version"), old = select.value;
  select.innerHTML = "";
  const matches = versions.filter(v => v.id.toLowerCase().includes(filter.toLowerCase()));
  for (const v of matches) {
    const option = document.createElement("option");
    option.value = v.id;
    option.textContent = v.id + "  ·  " + (v.type === "release" ? "RELEASE" : "SNAPSHOT");
    select.appendChild(option);
  }
  if ([...select.options].some(o => o.value === old)) select.value = old;
  $("version-count").textContent = matches.length + " ВЕРСИЙ";
  $("play").disabled = busy || !logged || !select.value;
}
async function loadVersions() {
  try {
    setState("ЗАГРУЗКА");
    versions = await window.flux.listVersions();
    renderVersions();
    log("Каталог загружен: " + versions.length + " версий.");
    setState("ГОТОВО");
  } catch (e) {
    setState("ОШИБКА");
    $("version-count").textContent = "НЕТ СОЕДИНЕНИЯ";
    log("Не удалось загрузить версии: " + (e.message || e));
  }
}
function applyAccount(data) {
  logged = !!data.loggedIn;
  $("account").textContent = logged ? "Игрок: " + data.name : "Аккаунт не подключён";
  $("login").textContent = logged ? "Аккаунт подключён" : "Подключить аккаунт";
  $("login").hidden = logged;
  $("logout").hidden = !logged;
  $("auth-note").textContent = logged
    ? "Авторизация сохранена на этом компьютере."
    : "Нужен аккаунт Minecraft: Java Edition. Вход сохраняется на этом ПК.";
  $("play").disabled = busy || !logged || !$("version").value;
}
$("search").addEventListener("input", e => renderVersions(e.target.value));
$("version").addEventListener("change", () => {
  $("play").disabled = busy || !logged || !$("version").value;
});
$("login").addEventListener("click", async () => {
  setBusy(true); setState("АВТОРИЗАЦИЯ");
  log("Открываю официальный вход Microsoft...");
  const result = await window.flux.login();
  if (result.ok) {
    applyAccount({ loggedIn: true, name: result.name });
    log("Аккаунт подключён: " + result.name);
    setState("АККАУНТ ПОДКЛЮЧЁН");
  } else {
    log("Ошибка входа: " + result.error);
    setState("ОШИБКА ВХОДА");
  }
  setBusy(false);
});
$("logout").addEventListener("click", async () => {
  await window.flux.logout();
  applyAccount({ loggedIn: false, name: "" });
  log("Локально сохранённая авторизация удалена.");
  setState("ВЫХОД ВЫПОЛНЕН");
});
$("play").addEventListener("click", async () => {
  if (!logged || busy) return;
  const [width, height] = $("resolution").value.split("x").map(Number);
  setBusy(true);
  $("progress-bar").style.width = "4%";
  setState("ЗАПУСК");
  log("Запуск Minecraft " + $("version").value + "...");
  const result = await window.flux.launch({
    version: $("version").value, ram: $("ram").value, width, height
  });
  if (!result.ok) {
    log(result.error); setState("ОШИБКА"); setBusy(false);
  } else {
    log("Запуск передан Minecraft. Первое скачивание может занять несколько минут.");
    setState("ЗАПУСКАЕТСЯ");
    $("progress-bar").style.width = "100%";
    setBusy(false);
  }
});
$("official").addEventListener("click", () => window.flux.openOfficial());
window.flux.onLog(log);
window.flux.onProgress(p => {
  if (p && typeof p === "object") {
    const value = Number(p.percentage ?? p.percent ?? 0);
    if (Number.isFinite(value) && value > 0) $("progress-bar").style.width = Math.min(100, value) + "%";
    log("Загрузка: " + JSON.stringify(p));
  }
});
window.flux.onClosed(() => {
  $("progress-bar").style.width = "0%";
  setState("ГОТОВО");
  log("Игровой процесс завершён.");
});
(async () => {
  try { applyAccount(await window.flux.status()); }
  catch (e) { log("Не удалось прочитать состояние аккаунта: " + (e.message || e)); }
  await loadVersions();
})();
