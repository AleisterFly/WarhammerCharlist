/* ==========================================================================
   Admin Panel — CRUD для базы данных (скиллы, таланты, и т.д.)
   ========================================================================== */

import { api } from '../api.js';
import { invalidateDatabase, invalidateGames } from '../app.js';
import { openCharacterWizard } from './character-wizard.js';

let currentTab = 'games';
let selectedClass = null;
let selectedTier = null;
let talentSelectedClass = null;
let talentSelectedTier = null;
let psychicView = 'minor';           // 'minor' | 'full'
let psychicSelectedDiscipline = null;
let _psychicMinorCache = null;
let _psychicDisciplinesCache = null;
let _psychicImagesCache = {};

let weaponsSelectedSource = null;    // выбранная группа (Основные, Миры-ульи и т.д.)
let weaponsCombatType = 'ranged';    // 'ranged' | 'melee'
let _weaponsReferenceCache = null;

let equipmentSelectedSource = null;  // выбранная группа снаряжения
let _equipmentReferenceCache = null;

/* ---------- Main render ---------- */

export async function renderAdmin(app, tab) {
  if (tab && ['games','classes','class-talents','psychic','weapons-ref','equipment-ref'].includes(tab)) {
    currentTab = tab;
  } else if (!tab) {
    currentTab = 'games';
  }

  let mainContent;
  if (currentTab === 'classes') {
    mainContent = await renderClassesAdmin();
  } else if (currentTab === 'class-talents') {
    mainContent = await renderClassTalentsAdmin();
  } else if (currentTab === 'psychic') {
    mainContent = await renderPsychicAdmin();
  } else if (currentTab === 'weapons-ref') {
    mainContent = await renderWeaponsRefAdmin();
  } else if (currentTab === 'equipment-ref') {
    mainContent = await renderEquipmentRefAdmin();
  } else {
    mainContent = await renderGamesAdmin();
  }

  app.innerHTML = `
    <div class="container container--narrow">
      <div class="header">
        <h1 class="header__title">\u2629 Админка \u2629</h1>
        <p class="header__sub">Управление базой данных</p>
      </div>

      <div class="nav-bar">
        <a href="#/" class="btn">\u2190 На главную</a>
        <a href="#/admin/games" class="btn btn--ghost ${currentTab === 'games' ? 'tab--active' : ''}">Игры и персонажи</a>
        <a href="#/admin/classes" class="btn btn--ghost ${currentTab === 'classes' ? 'tab--active' : ''}">Умения по классам</a>
        <a href="#/admin/class-talents" class="btn btn--ghost ${currentTab === 'class-talents' ? 'tab--active' : ''}">Таланты по классам</a>
        <a href="#/admin/psychic" class="btn btn--ghost ${currentTab === 'psychic' ? 'tab--active' : ''}">Психосилы</a>
        <a href="#/admin/weapons-ref" class="btn btn--ghost ${currentTab === 'weapons-ref' ? 'tab--active' : ''}">Оружие</a>
        <a href="#/admin/equipment-ref" class="btn btn--ghost ${currentTab === 'equipment-ref' ? 'tab--active' : ''}">Снаряжение</a>
      </div>

      <div id="adminContent">
        ${mainContent}
      </div>
    </div>`;
}

/* ---------- Classes admin (DM reference) ---------- */

async function renderClassesAdmin() {
  const [classes, skillDescs] = await Promise.all([api.getClasses(), api.getSkillDescriptions()]);

  // If no class selected yet — show class tiles
  if (!selectedClass) {
    return `
      <div class="block">
        <div class="block__title">Классы персонажей</div>
        <p style="color:#888;margin-bottom:16px;font-size:20px">Нажмите на класс, чтобы увидеть ступени развития и умения.</p>
        <div class="source-grid">
          ${classes.map(cls => `
            <div class="source-tile" onclick="selectClass('${escAttr(cls.name)}')">
              <div class="source-tile__name">${cls.name}</div>
              <div class="source-tile__count">${cls.tiers.length} ступ.</div>
            </div>
          `).join('')}
        </div>
      </div>`;
  }

  const cls = classes.find(c => c.name === selectedClass);
  if (!cls) { selectedClass = null; return renderClassesAdmin(); }

  // Class selected but no tier — show description + tier tabs
  const tier = selectedTier ? cls.tiers.find(t => t.name === selectedTier) : null;

  return `
    <div class="block">
      <div class="block__title">
        <button class="btn btn--small" onclick="selectClass(null)" style="margin-right:10px">\u2190 Назад</button>
        ${cls.name}
      </div>
      <p style="color:#aaa;margin-bottom:16px;font-size:20px">${cls.description}</p>

      <div class="tabs" style="flex-wrap:wrap">
        ${cls.tiers.map(t => `
          <a href="#" class="tab ${t.name === selectedTier ? 'tab--active' : ''}"
             onclick="event.preventDefault();selectTier('${escAttr(t.name)}')">${t.name}
            <span style="font-size:15px;opacity:.6;margin-left:4px">${t.xpRange}</span>
          </a>
        `).join('')}
      </div>

      ${tier ? `
        <div style="margin-top:16px">
          <p style="color:#aaa;font-size:20px;margin-bottom:14px">${tier.description || ''}</p>
          <table class="admin-table">
            <thead>
              <tr>
                <th>Умение</th>
                <th style="width:80px">Стоимость</th>
                <th>Требования</th>
              </tr>
            </thead>
            <tbody>
              ${(tier.skills || []).map(s => {
                const baseName = s.name.replace(/\+\d+$/, '').replace(/\s*\(.*\)$/, '').trim();
                const desc = skillDescs[baseName] || skillDescs[s.name] || '';
                const hasDesc = !!desc;
                const onClick = hasDesc ? `onclick="showRulebookEntry('${escAttr(s.name)}','${escAttr(desc)}')"` : '';
                return `
                <tr style="${hasDesc ? 'cursor:pointer' : ''}" ${onClick} ${hasDesc ? `title="Нажмите для описания"` : ''}>
                  <td style="${hasDesc ? 'color:#d4af37' : ''}">${s.name}</td>
                  <td style="text-align:center;color:#d4af37">${s.cost} оп.</td>
                  <td style="color:#888;font-size:18px">${s.requirements || '—'}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `<p style="color:#666;margin-top:16px;text-align:center">Выберите ступень развития выше</p>`}
    </div>`;
}

/* ---------- Class Talents admin (DM reference) ---------- */

async function renderClassTalentsAdmin() {
  const [classes, talentDescs] = await Promise.all([api.getClassTalents(), api.getTalentDescriptions()]);

  if (!talentSelectedClass) {
    return `
      <div class="block">
        <div class="block__title">Таланты по классам</div>
        <p style="color:#888;margin-bottom:16px;font-size:20px">Нажмите на класс, чтобы увидеть таланты по ступеням.</p>
        <div class="source-grid">
          ${classes.map(cls => `
            <div class="source-tile" onclick="selectTalentClass('${escAttr(cls.name)}')">
              <div class="source-tile__name">${cls.name}</div>
              <div class="source-tile__count">${cls.tiers.length} ступ.</div>
            </div>
          `).join('')}
        </div>
      </div>`;
  }

  const cls = classes.find(c => c.name === talentSelectedClass);
  if (!cls) { talentSelectedClass = null; return renderClassTalentsAdmin(); }

  const tier = talentSelectedTier ? cls.tiers.find(t => t.name === talentSelectedTier) : null;

  return `
    <div class="block">
      <div class="block__title">
        <button class="btn btn--small" onclick="selectTalentClass(null)" style="margin-right:10px">\u2190 Назад</button>
        ${cls.name}
      </div>

      <div class="tabs" style="flex-wrap:wrap">
        ${cls.tiers.map(t => `
          <a href="#" class="tab ${t.name === talentSelectedTier ? 'tab--active' : ''}"
             onclick="event.preventDefault();selectTalentTier('${escAttr(t.name)}')">${t.name}
            <span style="font-size:15px;opacity:.6;margin-left:4px">${t.xpRange}</span>
          </a>
        `).join('')}
      </div>

      ${tier ? `
        <div style="margin-top:16px">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Талант</th>
                <th style="width:80px">Стоимость</th>
                <th>Требования</th>
              </tr>
            </thead>
            <tbody>
              ${(tier.talents || []).map(t => {
                // Match group talents: "Основное Оружие (Лаз)" → "Основное Оружие"
                const baseName = t.name.replace(/\s*\([^)]*\)$/, '').trim();
                const desc = talentDescs[t.name] || talentDescs[baseName] || '';
                const hasDesc = !!desc;
                const onClick = hasDesc ? `onclick="showRulebookEntry('${escAttr(t.name)}','${escAttr(desc)}')"` : '';
                return `
                <tr style="${hasDesc ? 'cursor:pointer' : ''}" ${onClick}>
                  <td style="${hasDesc ? 'color:#d4af37' : ''}">${t.name}</td>
                  <td style="text-align:center;color:#d4af37">${t.cost} оп.</td>
                  <td style="color:#888;font-size:18px">${t.requirements || '—'}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `<p style="color:#666;margin-top:16px;text-align:center">Выберите ступень развития выше</p>`}
    </div>`;
}

/* ---------- Games & Characters admin ---------- */

async function renderGamesAdmin() {
  const games = await api.getGames();
  const characters = await api.getCharacters();

  return `
    <div class="block">
      <div class="block__title">
        Кампании
        <button class="btn btn--small" onclick="toggleGameForm()">+ Создать</button>
      </div>

      <div id="gameForm" style="display:none; margin-bottom:20px; padding:16px; background:rgba(0,0,0,.3); border-radius:6px;">
        <div class="form-group">
          <label>Название</label>
          <input name="gameName">
        </div>
        <div class="form-group">
          <label>Описание</label>
          <input name="gameDesc">
        </div>
        <div class="form-group">
          <label>Картинка</label>
          <input name="gameImage" placeholder="/assets/...">
        </div>
        <button class="btn" onclick="submitGame()" style="margin-top:8px">Создать</button>
      </div>

      ${games.map(g => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border-bottom:1px solid rgba(74,53,32,.4);">
          <div>
            <strong style="color:#d4af37">${g.name}</strong>
            <span style="color:#666"> — ${g.description}</span>
          </div>
          <button class="btn btn--small btn--danger" onclick="deleteGame('${g.id}')">Удалить</button>
        </div>
      `).join('')}
    </div>

    <div class="block">
      <div class="block__title">
        Персонажи
        <span style="display:inline-flex;gap:6px">
          <button class="btn btn--small" onclick="launchCharWizard()">🧙 Мастер</button>
          <button class="btn btn--small btn--ghost" onclick="toggleCharForm()">+ Быстрый</button>
        </span>
      </div>

      <div id="charForm" style="display:none; margin-bottom:20px; padding:16px; background:rgba(0,0,0,.3); border-radius:6px;">
        <div class="form-group">
          <label>Кампания</label>
          <select name="charGameId">
            ${games.map(g => `<option value="${g.id}">${g.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Имя персонажа</label>
          <input name="charName">
        </div>
        <div class="form-group">
          <label>Профессия</label>
          <input name="charProfession">
        </div>
        <div class="form-group">
          <label>Портрет (путь)</label>
          <input name="charPortrait" placeholder="/assets/... или /uploads/...">
          <input type="file" accept="image/*" onchange="uploadForField(this, 'charPortrait')" style="margin-top:4px">
        </div>
        <button class="btn" onclick="submitChar()" style="margin-top:8px">Создать</button>
      </div>

      ${characters.map(c => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border-bottom:1px solid rgba(74,53,32,.4);">
          <div>
            <strong style="color:#d4af37">${c.general.name}</strong>
            <span style="color:#666"> — ${c.general.profession} (${c.gameId})</span>
          </div>
          <div style="display:flex;gap:6px;">
            <a href="#/character/${c.id}" class="btn btn--small">Открыть</a>
            <button class="btn btn--small btn--danger" onclick="deleteChar('${c.id}')">Удалить</button>
          </div>
        </div>
      `).join('')}
    </div>`;
}

/* ---------- Global event handlers ---------- */

window.showRulebookEntry = function (name, description) {
  showModal(`
    <h2 style="color:#d4af37;margin-bottom:12px;font-size:30px;font-weight:700">${name}</h2>
    <div style="color:#ccc;line-height:1.8;font-size:23px;white-space:pre-wrap">${description}</div>
  `);
};

window.selectTalentClass = async function (name) {
  talentSelectedClass = name;
  talentSelectedTier = null;
  const app = document.getElementById('app');
  await renderAdmin(app, 'class-talents');
};

window.selectTalentTier = async function (name) {
  talentSelectedTier = name;
  const app = document.getElementById('app');
  await renderAdmin(app, 'class-talents');
};

window.selectClass = async function (name) {
  selectedClass = name;
  selectedTier = null;
  const app = document.getElementById('app');
  await renderAdmin(app, 'classes');
};

window.selectTier = async function (name) {
  selectedTier = name;
  const app = document.getElementById('app');
  await renderAdmin(app, 'classes');
};

window.toggleGameForm = function () {
  const f = document.getElementById('gameForm');
  f.style.display = f.style.display === 'none' ? 'block' : 'none';
};

window.toggleCharForm = function () {
  const f = document.getElementById('charForm');
  f.style.display = f.style.display === 'none' ? 'block' : 'none';
};

window.submitGame = async function () {
  const name = document.querySelector('[name=gameName]').value.trim();
  const desc = document.querySelector('[name=gameDesc]').value.trim();
  const image = document.querySelector('[name=gameImage]').value.trim();
  if (!name) return toast('Название обязательно');
  await api.createGame({ name, description: desc, image, characters: [] });
  invalidateGames();
  toast('Кампания создана!');
  const app = document.getElementById('app');
  await renderAdmin(app, 'games');
};

window.deleteGame = async function (id) {
  if (!confirm('Удалить кампанию?')) return;
  await api.deleteGame(id);
  invalidateGames();
  toast('Удалено');
  const app = document.getElementById('app');
  await renderAdmin(app, 'games');
};

window.launchCharWizard = async function () {
  const games = await api.getGames();
  if (!games.length) return toast('Сначала создай хотя бы одну кампанию');
  showModal(`
    <h2 style="color:#d4af37;margin-bottom:14px;font-size:30px">В какую кампанию?</h2>
    <select id="wizGameSel" style="width:100%;font-size:22px;padding:10px;background:#1a1410;color:#d4af37;border:2px solid #4a3520;border-radius:5px">
      ${games.map(g => `<option value="${g.id}">${g.name}</option>`).join('')}
    </select>
    <button class="btn" style="margin-top:14px;width:100%" onclick="closeModal();window.__startWiz(document.getElementById('wizGameSel').value)">Запустить мастер</button>
  `);
};

window.__startWiz = function (gameId) {
  openCharacterWizard(gameId);
};

window.submitChar = async function () {
  const gameId = document.querySelector('[name=charGameId]').value;
  const name = document.querySelector('[name=charName]').value.trim();
  const profession = document.querySelector('[name=charProfession]').value.trim();
  const portrait = document.querySelector('[name=charPortrait]').value.trim();
  if (!name) return toast('Имя обязательно');

  await api.createCharacter({
    gameId,
    general: {
      name, portrait, profession,
      rank: '1', wounds: '10', thrones: '0',
      experience: '0 / 5000', insanity: '0', corruption: '0', fate: '3',
    },
    characteristics: {
      WS: '25', BS: '25', STR: '25', TH: '25', AG: '25',
      INT: '25', PER: '25', WP: '25', FEL: '25', INF: '25',
    },
    skills: [], talents: [], minorPsychic: [], psychic: [],
    weapons: [], armor: [], items: [],
    slots: {},
    notes: '',
  });
  toast('Персонаж создан!');
  const app = document.getElementById('app');
  await renderAdmin(app, 'games');
};

window.deleteChar = async function (id) {
  if (!confirm('Удалить персонажа?')) return;
  await api.deleteCharacter(id);
  toast('Удалено');
  const app = document.getElementById('app');
  await renderAdmin(app, 'games');
};


/* ---------- Psychic Powers admin ---------- */

async function renderPsychicAdmin() {
  const [minorData, disciplines, images] = await Promise.all([
    api.getMinorPsychic(),
    api.getPsychicDisciplines(),
    api.getPsychicImages(),
  ]);
  _psychicMinorCache = minorData.powers || [];
  _psychicDisciplinesCache = disciplines;
  _psychicImagesCache = images;

  const minorActive = psychicView === 'minor';

  let tableHtml = '';
  if (minorActive) {
    tableHtml = `
      <table class="admin-table" style="margin-top:16px">
        <thead>
          <tr>
            <th>Психосила</th>
            <th style="width:60px;text-align:center">Порог</th>
            <th>Время</th>
            <th style="width:60px;text-align:center">Поддерж.</th>
            <th>Дистанция</th>
          </tr>
        </thead>
        <tbody>
          ${_psychicMinorCache.map(p => `
            <tr style="cursor:pointer" onclick="showPsychicPowerModal('${escAttr(p.name)}','minor')">
              <td style="color:#d4af37">${p.name}</td>
              <td style="text-align:center">${p.threshold}</td>
              <td style="color:#888;font-size:18px">${p.time}</td>
              <td style="text-align:center;color:${p.sustain === 'Да' ? '#d4af37' : '#555'}">${p.sustain}</td>
              <td style="color:#888;font-size:18px">${p.range}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;
  } else {
    // Full disciplines view
    if (!psychicSelectedDiscipline) {
      tableHtml = `
        <div class="source-grid">
          ${disciplines.map(d => `
            <div class="source-tile" onclick="selectPsychicDiscipline('${escAttr(d.name)}')">
              <div class="source-tile__name">${d.name}</div>
              <div class="source-tile__count">${d.powers.length} сил</div>
            </div>
          `).join('')}
        </div>`;
    } else {
      const disc = disciplines.find(d => d.name === psychicSelectedDiscipline);
      if (!disc) { psychicSelectedDiscipline = null; return renderPsychicAdmin(); }
      tableHtml = `
        <div style="margin-top:16px">
          <p style="color:#888;font-size:20px;margin-bottom:12px;font-style:italic">${disc.description}</p>
          <table class="admin-table">
            <thead>
              <tr>
                <th>Психосила</th>
                <th style="width:60px;text-align:center">Порог</th>
                <th>Время</th>
                <th style="width:60px;text-align:center">Поддерж.</th>
                <th>Дистанция</th>
              </tr>
            </thead>
            <tbody>
              ${disc.powers.map(p => `
                <tr style="cursor:pointer" onclick="showPsychicPowerModal('${escAttr(p.name)}','full')">
                  <td style="color:#d4af37">${p.name}</td>
                  <td style="text-align:center">${p.threshold}</td>
                  <td style="color:#888;font-size:18px">${p.time}</td>
                  <td style="text-align:center;color:${p.sustain === 'Да' ? '#d4af37' : '#555'}">${p.sustain}</td>
                  <td style="color:#888;font-size:18px">${p.range}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;
    }
  }

  return `
    <div class="block">
      <div class="block__title">Психосилы — справочник</div>

      <div class="tabs" style="margin-bottom:0">
        <a href="#" class="tab ${minorActive ? 'tab--active' : ''}"
           onclick="event.preventDefault();switchPsychicView('minor')">Малые психосилы</a>
        <a href="#" class="tab ${!minorActive ? 'tab--active' : ''}"
           onclick="event.preventDefault();switchPsychicView('full')">Психические дисциплины</a>
      </div>

      ${!minorActive && psychicSelectedDiscipline ? `
        <div style="margin-top:12px">
          <button class="btn btn--small" onclick="selectPsychicDiscipline(null)" style="margin-right:10px">← Назад</button>
          <strong style="color:#d4af37">${psychicSelectedDiscipline}</strong>
        </div>
      ` : ''}

      ${tableHtml}
    </div>`;
}

window.switchPsychicView = async function (view) {
  psychicView = view;
  psychicSelectedDiscipline = null;
  const app = document.getElementById('app');
  await renderAdmin(app, 'psychic');
};

window.selectPsychicDiscipline = async function (name) {
  psychicSelectedDiscipline = name;
  const app = document.getElementById('app');
  await renderAdmin(app, 'psychic');
};

window.showPsychicPowerModal = function (name, source) {
  // Find the power in cache
  let power = null;
  if (source === 'minor') {
    power = (_psychicMinorCache || []).find(p => p.name === name);
  } else {
    for (const disc of (_psychicDisciplinesCache || [])) {
      const found = disc.powers.find(p => p.name === name);
      if (found) { power = found; break; }
    }
  }
  if (!power) return;

  const img = _psychicImagesCache[name] || '';

  showModal(`
    <h2 style="color:#d4af37;margin-bottom:8px;font-size:30px;font-weight:700">${power.name}</h2>

    ${img ? `<img src="${img}" alt="${power.name}"
      style="max-width:100%;border-radius:8px;margin:8px 0 12px;display:block">` : ''}

    <div style="display:flex;flex-wrap:wrap;gap:12px;margin-bottom:12px;font-size:20px;color:#aaa">
      <span>⚡ Порог: <strong style="color:#d4af37">${power.threshold}</strong></span>
      <span>⏱ ${power.time}</span>
      <span>🔄 Поддержание: <strong style="color:${power.sustain === 'Да' ? '#d4af37' : '#555'}">${power.sustain}</strong></span>
      <span>📍 ${power.range}</span>
    </div>

    <div style="color:#ccc;line-height:1.75;font-size:21px;white-space:pre-wrap;margin-bottom:16px">${power.description}</div>

    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <label class="btn btn--small" style="cursor:pointer">
        ${img ? 'Заменить изображение' : '+ Добавить изображение'}
        <input type="file" accept="image/*" style="display:none"
               onchange="uploadPsychicImageFile('${escAttr(name)}', this)">
      </label>
      ${img ? `<button class="btn btn--small btn--danger" onclick="deletePsychicImageHandler('${escAttr(name)}','${source}')">Удалить изображение</button>` : ''}
    </div>
  `);
};

window.uploadPsychicImageFile = async function (name, input) {
  const file = input.files[0];
  if (!file) return;
  try {
    const result = await api.uploadImage(file);
    await api.savePsychicImage(name, result.path);
    _psychicImagesCache[name] = result.path;
    // find which source
    const inMinor = (_psychicMinorCache || []).some(p => p.name === name);
    showPsychicPowerModal(name, inMinor ? 'minor' : 'full');
    toast('Изображение сохранено');
  } catch (e) {
    console.error(e);
    toast('Ошибка загрузки');
  }
};

window.deletePsychicImageHandler = async function (name, source) {
  try {
    await api.deletePsychicImage(name);
    delete _psychicImagesCache[name];
    showPsychicPowerModal(name, source);
    toast('Изображение удалено');
  } catch (e) {
    console.error(e);
    toast('Ошибка');
  }
};

/* ---------- Weapons Reference admin ---------- */

async function renderWeaponsRefAdmin() {
  if (!_weaponsReferenceCache) {
    _weaponsReferenceCache = await api.getWeaponsReference();
  }
  const sources = _weaponsReferenceCache;

  const rangedActive = weaponsCombatType === 'ranged';

  let tableHtml = '';
  if (!weaponsSelectedSource) {
    // Show source tiles
    tableHtml = `
      <div class="source-grid">
        ${sources.map(s => {
          const cnt = rangedActive ? (s.ranged || []).length : (s.melee || []).length;
          return `
            <div class="source-tile" onclick="selectWeaponsSource('${escAttr(s.name)}')">
              <div class="source-tile__name">${s.name}</div>
              <div class="source-tile__count">${cnt} единиц</div>
            </div>`;
        }).join('')}
      </div>`;
  } else {
    const src = sources.find(s => s.name === weaponsSelectedSource);
    if (!src) { weaponsSelectedSource = null; return renderWeaponsRefAdmin(); }
    const weapons = rangedActive ? (src.ranged || []) : (src.melee || []);

    // Group by category
    const byCategory = {};
    for (const w of weapons) {
      if (!byCategory[w.category]) byCategory[w.category] = [];
      byCategory[w.category].push(w);
    }

    tableHtml = `<div style="margin-top:16px">`;
    for (const [cat, list] of Object.entries(byCategory)) {
      tableHtml += `
        <div style="margin-bottom:20px">
          <div style="color:#d4af37;font-weight:700;font-size:20px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px">${cat}</div>
          <table class="admin-table">
            <thead>
              <tr>
                <th>Название</th>
                <th style="width:80px">Класс</th>
                ${rangedActive ? `
                  <th style="width:60px;text-align:center">Дист.</th>
                  <th style="width:70px;text-align:center">РоФ</th>
                ` : `
                  <th style="width:60px;text-align:center">Дист.</th>
                `}
                <th style="width:110px">Урон</th>
                <th style="width:40px;text-align:center">Бро</th>
                ${rangedActive ? `<th style="width:40px;text-align:center">Об</th>` : ''}
                <th>Особенности</th>
                <th style="width:55px;text-align:center">Вес</th>
                <th style="width:55px;text-align:center">Цена</th>
                <th style="width:90px">Доступность</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(w => `
                <tr style="cursor:pointer" onclick="showWeaponModal('${escAttr(w.name)}','${escAttr(weaponsSelectedSource)}','${rangedActive ? 'ranged' : 'melee'}')">
                  <td style="color:#d4af37;font-weight:600">${w.name}</td>
                  <td style="color:#888;font-size:18px">${w.class}</td>
                  ${rangedActive ? `
                    <td style="text-align:center;font-size:18px">${w.range}</td>
                    <td style="text-align:center;font-size:17px;color:#aaa">${w.rof}</td>
                  ` : `
                    <td style="text-align:center;font-size:18px">${w.range || '---'}</td>
                  `}
                  <td style="font-size:18px;color:#e8d5a0">${w.damage}</td>
                  <td style="text-align:center">${w.penetration}</td>
                  ${rangedActive ? `<td style="text-align:center;color:#aaa">${w.clip}</td>` : ''}
                  <td style="font-size:17px;color:#999">${w.special}</td>
                  <td style="text-align:center;font-size:18px;color:#888">${w.weight}</td>
                  <td style="text-align:center;font-size:18px;color:#d4af37">${w.price}</td>
                  <td style="font-size:17px;color:${availColor(w.availability)}">${w.availability}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;
    }
    tableHtml += '</div>';
  }

  return `
    <div class="block">
      <div class="block__title">Оружие — справочник</div>

      <div class="tabs" style="margin-bottom:0">
        <a href="#" class="tab ${rangedActive ? 'tab--active' : ''}"
           onclick="event.preventDefault();switchWeaponsCombatType('ranged')">⚙ Дистанционное</a>
        <a href="#" class="tab ${!rangedActive ? 'tab--active' : ''}"
           onclick="event.preventDefault();switchWeaponsCombatType('melee')">⚔ Ближний бой</a>
      </div>

      ${weaponsSelectedSource ? `
        <div style="margin-top:12px">
          <button class="btn btn--small" onclick="selectWeaponsSource(null)">← Назад</button>
          <strong style="color:#d4af37;margin-left:10px">${weaponsSelectedSource}</strong>
        </div>
      ` : ''}

      ${tableHtml}
    </div>`;
}

function availColor(avail) {
  if (!avail || avail === '---') return '#666';
  if (avail === 'Раритет') return '#ff6b6b';
  if (avail === 'Раритетная' || avail === 'Редкая') return '#e07070';
  if (avail === 'Скудная') return '#e0a050';
  if (avail === 'Средняя') return '#aaa';
  if (avail === 'Распространённая' || avail === 'Обильная' || avail === 'Изобильная') return '#7ec87e';
  return '#aaa';
}

window.switchWeaponsCombatType = async function (type) {
  weaponsCombatType = type;
  weaponsSelectedSource = null;
  const app = document.getElementById('app');
  await renderAdmin(app, 'weapons-ref');
};

window.selectWeaponsSource = async function (name) {
  weaponsSelectedSource = name;
  const app = document.getElementById('app');
  await renderAdmin(app, 'weapons-ref');
};

window.showWeaponModal = function (name, sourceName, combatType) {
  if (!_weaponsReferenceCache) return;
  const src = _weaponsReferenceCache.find(s => s.name === sourceName);
  if (!src) return;
  const list = combatType === 'ranged' ? (src.ranged || []) : (src.melee || []);
  const w = list.find(x => x.name === name);
  if (!w) return;

  const isRanged = combatType === 'ranged';

  showModal(`
    <h2 style="color:#d4af37;margin-bottom:4px;font-size:30px;font-weight:700">${w.name}</h2>
    <div style="color:#666;font-size:18px;margin-bottom:12px">${sourceName} · ${w.category}</div>

    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-bottom:14px;font-size:20px">
      <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
        <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Класс</div>
        <div style="color:#ccc">${w.class}</div>
      </div>
      <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
        <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Урон</div>
        <div style="color:#e8d5a0;font-weight:600">${w.damage}</div>
      </div>
      <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
        <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Бронебойность</div>
        <div style="color:#ccc">${w.penetration}</div>
      </div>
      <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
        <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Дистанция</div>
        <div style="color:#ccc">${w.range || '---'}</div>
      </div>
      ${isRanged ? `
        <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
          <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">РоФ</div>
          <div style="color:#ccc">${w.rof}</div>
        </div>
        <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
          <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Обойма</div>
          <div style="color:#ccc">${w.clip}</div>
        </div>
        <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
          <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Перезарядка</div>
          <div style="color:#ccc">${w.reload}</div>
        </div>
      ` : ''}
      <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
        <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Вес</div>
        <div style="color:#ccc">${w.weight}</div>
      </div>
      <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
        <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Цена</div>
        <div style="color:#d4af37">${w.price}</div>
      </div>
      <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
        <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Доступность</div>
        <div style="color:${availColor(w.availability)}">${w.availability}</div>
      </div>
    </div>

    ${w.special && w.special !== '---' ? `
      <div style="background:rgba(212,175,55,.08);border:1px solid rgba(212,175,55,.2);border-radius:6px;padding:10px;font-size:20px">
        <span style="color:#d4af37;font-weight:600">Особенности: </span>
        <span style="color:#ccc">${w.special}</span>
      </div>
    ` : ''}
  `);
};

/* ---------- Equipment Reference ---------- */

const EQUIP_CAT_LABELS = {
  armor:      'Доспехи',
  ammo:       'Боеприпасы',
  clothing:   'Снаряжение',
  tools:      'Инструменты',
  substances: 'Вещества и пайки',
  services:   'Услуги',
  cybernetics:'Кибернетика',
  implants:   'Имплантаты',
  servitors:  'Сервиторы',
};

async function renderEquipmentRefAdmin() {
  if (!_equipmentReferenceCache) {
    _equipmentReferenceCache = await api.getEquipmentReference();
  }
  const sources = _equipmentReferenceCache;

  let tableHtml = '';
  if (!equipmentSelectedSource) {
    // Source tile grid
    tableHtml = `
      <div class="source-grid">
        ${sources.map(s => {
          const total = Object.values(s).filter(Array.isArray).reduce((n, a) => n + a.length, 0);
          return `
            <div class="source-tile" onclick="selectEquipmentSource('${escAttr(s.name)}')">
              <div class="source-tile__name">${s.name}</div>
              <div class="source-tile__count">${total} позиций</div>
            </div>`;
        }).join('')}
      </div>`;
  } else {
    const src = sources.find(s => s.name === equipmentSelectedSource);
    if (!src) { equipmentSelectedSource = null; return renderEquipmentRefAdmin(); }

    tableHtml = '<div style="margin-top:16px">';
    for (const [catKey, label] of Object.entries(EQUIP_CAT_LABELS)) {
      const items = src[catKey];
      if (!items || items.length === 0) continue;

      const isArmor = catKey === 'armor';
      tableHtml += `
        <div style="margin-bottom:24px">
          <div style="color:#d4af37;font-weight:700;font-size:20px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px">${label}</div>
          <table class="admin-table">
            <thead>
              <tr>
                <th>Название</th>
                ${isArmor ? `<th style="width:40px;text-align:center">Бр</th><th>Защищает</th>` : `<th style="width:55px;text-align:center">Вес</th>`}
                <th style="width:70px;text-align:center">Цена</th>
                <th style="width:120px">Доступность</th>
                ${!isArmor ? `<th>Примечания</th>` : ''}
              </tr>
            </thead>
            <tbody>
              ${items.map(item => `
                <tr style="cursor:pointer" onclick="showEquipmentModal('${escAttr(item.name)}','${escAttr(equipmentSelectedSource)}','${catKey}')">
                  <td style="color:#d4af37;font-weight:600">${item.name}</td>
                  ${isArmor ? `
                    <td style="text-align:center;font-weight:700;color:#e8d5a0">${item.ap}</td>
                    <td style="font-size:18px;color:#aaa">${item.locations}</td>
                  ` : `
                    <td style="text-align:center;font-size:18px;color:#888">${item.weight || '---'}</td>
                  `}
                  <td style="text-align:center;color:#d4af37;font-size:18px">${item.price}</td>
                  <td style="font-size:17px;color:${availColor(item.availability)}">${item.availability}</td>
                  ${!isArmor ? `<td style="font-size:17px;color:#888">${item.notes || ''}</td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;
    }
    tableHtml += '</div>';
  }

  return `
    <div class="block">
      <div class="block__title">Снаряжение — справочник</div>

      ${equipmentSelectedSource ? `
        <div style="margin-top:12px">
          <button class="btn btn--small" onclick="selectEquipmentSource(null)">← Назад</button>
          <strong style="color:#d4af37;margin-left:10px">${equipmentSelectedSource}</strong>
        </div>
      ` : ''}

      ${tableHtml}
    </div>`;
}

window.selectEquipmentSource = async function (name) {
  equipmentSelectedSource = name;
  const app = document.getElementById('app');
  await renderAdmin(app, 'equipment-ref');
};

window.showEquipmentModal = function (name, sourceName, catKey) {
  if (!_equipmentReferenceCache) return;
  const src = _equipmentReferenceCache.find(s => s.name === sourceName);
  if (!src) return;
  const items = src[catKey] || [];
  const item = items.find(x => x.name === name);
  if (!item) return;

  const isArmor = catKey === 'armor';
  const catLabel = EQUIP_CAT_LABELS[catKey] || catKey;

  showModal(`
    <h2 style="color:#d4af37;margin-bottom:4px;font-size:30px;font-weight:700">${item.name}</h2>
    <div style="color:#666;font-size:18px;margin-bottom:14px">${sourceName} · ${catLabel}</div>

    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-bottom:14px;font-size:20px">
      ${isArmor ? `
        <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
          <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Броня</div>
          <div style="color:#e8d5a0;font-weight:700;font-size:24px">${item.ap}</div>
        </div>
        <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
          <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Защищает</div>
          <div style="color:#ccc">${item.locations}</div>
        </div>
      ` : `
        <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
          <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Вес</div>
          <div style="color:#ccc">${item.weight || '---'}</div>
        </div>
      `}
      <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
        <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Цена</div>
        <div style="color:#d4af37;font-weight:600">${item.price}</div>
      </div>
      <div style="background:rgba(255,255,255,.04);border-radius:6px;padding:8px">
        <div style="color:#666;font-size:15px;text-transform:uppercase;margin-bottom:2px">Доступность</div>
        <div style="color:${availColor(item.availability)}">${item.availability}</div>
      </div>
    </div>

    ${!isArmor && item.notes ? `
      <div style="background:rgba(212,175,55,.08);border:1px solid rgba(212,175,55,.2);border-radius:6px;padding:10px;font-size:20px">
        <span style="color:#d4af37;font-weight:600">Примечания: </span>
        <span style="color:#ccc">${item.notes}</span>
      </div>
    ` : ''}
  `);
};

/* ---------- Helpers ---------- */

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function escAttr(str) {
  return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}
