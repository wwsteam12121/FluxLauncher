const $ = id => document.getElementById(id);
let settings = null;
let versionData = null;

function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2600);
}

function navigate(page) {
  document.querySelectorAll('.page').forEach(el => el.classList.toggle('active', el.id === `page-${page}`));
  document.querySelectorAll('.nav-item[data-page]').forEach(el => el.classList.toggle('active', el.dataset.page === page));
  const labels = { home: 'ГЛАВНАЯ', versions: 'ВЕРСИИ', mods: 'МОДЫ И СБОРКИ', skins: 'СКИНЫ', settings: 'НАСТРОЙКИ' };
  $('page-label').textContent = labels[page] || 'ГЛАВНАЯ';
}

document.querySelectorAll('.nav-item[data-page]').forEach(btn => btn.addEventListener('click', () => navigate(btn.dataset.page)));
document.querySelectorAll('[data-go]').forEach(btn => btn.addEventListener('click', () => navigate(btn.dataset.go)));

async function loadSettings() {
  settings = await window.flux.readSettings();
  $('memory-input').value = settings.memory;
  $('directory-input').value = settings.gameDirectory;
  $('resolution-input').value = settings.resolution;
  $('version-select').value = settings.selectedVersion;
  $('selected-version-label').textContent = settings.selectedVersion;
}

async function loadVersions() {
  const select = $('version-select');
  $('version-status').textContent = 'Загрузка официального списка версий...';
  $('refresh-versions').textContent = 'Загрузка...';
  try {
    versionData = await window.flux.listVersions();
    select.innerHTML = '';
    for (const version of versionData.versions) {
      const option = document.createElement('option');
      option.value = version.id;
      option.textContent = version.id;
      select.appendChild(option);
    }
    const selected = settings?.selectedVersion;
    if (selected && [...select.options].some(o => o.value === selected)) select.value = selected;
    else if (versionData.latest?.release) select.value = versionData.latest.release;
    $('selected-version-label').textContent = select.value;
    $('version-status').textContent = `Получено ${versionData.versions.length} последних релизов. Источник: Mojang.`;
  } catch (error) {
    $('version-status').textContent = `Не удалось загрузить список: ${error.message}`;
    toast('Не удалось получить список версий');
  } finally {
    $('refresh-versions').textContent = '↻ Обновить';
  }
}

$('version-select').addEventListener('change', () => $('selected-version-label').textContent = $('version-select').value);
$('refresh-versions').addEventListener('click', loadVersions);
$('save-version').addEventListener('click', async () => {
  settings = await window.flux.saveSettings({ ...settings, selectedVersion: $('version-select').value });
  $('selected-version-label').textContent = settings.selectedVersion;
  toast('Версия сохранена');
});
$('save-settings').addEventListener('click', async () => {
  settings = await window.flux.saveSettings({
    ...settings,
    memory: $('memory-input').value,
    gameDirectory: $('directory-input').value,
    resolution: $('resolution-input').value
  });
  $('settings-status').textContent = 'Настройки успешно сохранены.';
  toast('Настройки сохранены');
});
$('play-button').addEventListener('click', () => toast('Запуск Minecraft будет добавлен на этапе 2'));
$('skin-info').addEventListener('click', () => toast('Скины подключим после Microsoft-авторизации'));

(async function init() {
  try {
    await loadSettings();
    await loadVersions();
  } catch (error) {
    toast(`Ошибка запуска: ${error.message}`);
  }
})();