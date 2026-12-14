const $ = id => document.getElementById(id);
let versions = [];
let logged = false;

function log(message) {
  const box = $("logs");
  const line = document.createElement("div");
  line.textContent = `[${new Date().toLocaleTimeString()}] ${String(message)}`;
  box.appendChild(line);
  box.scrollTop = box.scrollHeight;
}
function renderVersions(filter = "") {
  const select = $("version");
  const previous = select.value;
  select.innerHTML = "";
  const matches = versions.filter(v => v.id.toLowerCase().includes(filter.toLowerCase()));
  for (const v of matches) {
    const option = document.createElement("option");
    option.value = v.id;
    option.textContent = `${v.id} · ${v.type === "release" ? "релиз" : "снапшот"}`;
    select.appendChild(option);
  }
  if ([...select.options].some(o => o.value === previous)) select.value = previous;
}
async function loadVersions() {
  try {
    $("state").textContent = "ЗАГРУЗКА СПИСКА";
    versions = await window.flux.listVersions();
    renderVersions();
    $("state").textContent = "ГОТОВО";
    log(`Получено версий: ${versions.length}`);
  } catch (e) {
    $("state").textContent = "ОШИБКА";
    log(`Не удалось получить список версий: ${e.message || e}`);
  }
}
$("search").addEventListener("input", e => renderVersions(e.target.value));
$("login").addEventListener("click", async () => {
  $("login").disabled = true;
  $("state").textContent = "АВТОРИЗАЦИЯ";
  log("Запрос официального входа Microsoft...");
  const result = await window.flux.login();
  if (result.ok) {
    logged = true;
    $("account").innerHTML = `<i></i> ${result.name}`;
    $("login").textContent = "Аккаунт подключён";
    $("play").disabled = false;
    $("state").textContent = "АККАУНТ ПОДКЛЮЧЁН";
  } else {
    log(`Ошибка входа: ${result.error}`);
    $("state").textContent = "ОШИБКА ВХОДА";
    $("login").disabled = false;
  }
});
$("play").addEventListener("click", async () => {
  if (!logged) return;
  const [width, height] = $("resolution").value.split("x").map(Number);
  $("play").disabled = true;
  $("state").textContent = "ЗАПУСК";
  log(`Запуск Minecraft ${$("version").value}...`);
  const result = await window.flux.launch({
    version: $("version").value, ram: $("ram").value, width, height
  });
  if (!result.ok) {
    log(result.error);
    $("state").textContent = "ОШИБКА";
  } else {
    log("Команда запуска передана. Смотри сообщения в консоли.");
    $("state").textContent = "ЗАПУСКАЕТСЯ";
  }
  $("play").disabled = false;
});
$("official").addEventListener("click", () => window.flux.openOfficial());
window.flux.onLog(log);
window.flux.onProgress(p => {
  if (p && typeof p === "object") log(`Загрузка: ${JSON.stringify(p)}`);
});
loadVersions();
