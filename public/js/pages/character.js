/* ==========================================================================
   Character Sheet — просмотр + визуальное редактирование
   ========================================================================== */

import { api } from '../api.js';
import { loadDatabase } from '../app.js';

let char = null;   // current character data
let db   = null;   // database cache
let skillDescs  = {};  // rulebook skill descriptions
let talentDescs = {};  // rulebook talent descriptions
let minorPsychicRef = null;  // { powers: [...] }
let psychicDiscsRef = null;  // [{ name, powers: [...] }]
let weaponsRef      = null;  // [{ name, ranged: [...], melee: [...] }]
let equipRef        = null;  // [{ name, armor[], ammo[], clothing[], ... }]
let customLib       = null;  // { weapons: {ranged,melee}, armor[], gear: {...} }
let editMode = false;  // global edit mode toggle (persists within session)

/* ==========================================================================
   MAIN RENDER
   ========================================================================== */

export async function renderCharacter(app, charId) {
  [char, db, skillDescs, talentDescs, minorPsychicRef, psychicDiscsRef, weaponsRef, equipRef, customLib] = await Promise.all([
    api.getCharacter(charId),
    loadDatabase(),
    api.getSkillDescriptions(),
    api.getTalentDescriptions(),
    api.getMinorPsychic(),
    api.getPsychicDisciplines(),
    api.getWeaponsReference(),
    api.getEquipmentReference(),
    api.getCustomItems(),
  ]);
  mergeCustomLibIntoRefs();

  app.innerHTML = `
    <div class="container">
      <div class="nav-bar">
        <a href="#/game/${char.gameId}" class="btn">\u2190 Назад</a>
      </div>

      <div class="header">
        <h1 class="header__title">\u2629 ${char.general.name.toUpperCase()} \u2629</h1>
        <p class="header__sub">На службе Императора</p>
      </div>

      ${renderEditToggle()}

      <div class="sheet">
        <!-- Left column -->
        <div>
          ${renderGeneralBlock()}
          ${renderListBlock('skills',       'Умения',         'skills')}
          ${renderListBlock('talents',      'Таланты',        'talents')}
          ${renderListBlock('minorPsychic', 'Малые психосилы','minorPsychic')}
          ${renderListBlock('psychic',      'Психосилы',      'psychic')}
        </div>

        <!-- Center column -->
        <div>
          ${renderCharacteristicsBlock()}
          ${renderSlotsBlock()}
        </div>

        <!-- Right column -->
        <div>
          ${renderIconBlock('weapons', 'Арсенал',    'weapons')}
          ${renderIconBlock('armor',   'Доспехи',    'armor')}
          ${renderIconBlock('items',   'Снаряжение', 'items')}
          ${renderNotesBlock()}
        </div>
      </div>
    </div>`;

  bindEvents();
}

/* ==========================================================================
   EDIT MODE TOGGLE
   ========================================================================== */

function renderEditToggle() {
  return `
    <div class="edit-toggle">
      <span class="edit-toggle__status ${editMode ? 'edit-toggle__status--active' : ''}">
        ${editMode ? 'РЕДАКТИРОВАНИЕ АКТИВНО' : 'РЕДАКТИРОВАНИЕ ВЫКЛЮЧЕНО'}
      </span>
      <label class="edit-toggle__label">
        <input class="edit-toggle__checkbox" type="checkbox" id="editModeCheck"
               ${editMode ? 'checked' : ''}
               onchange="toggleEditMode(this.checked)">
        Редактирование
      </label>
    </div>`;
}

window.toggleEditMode = function (enabled) {
  editMode = enabled;
  rerender();
};

/* ==========================================================================
   GENERAL INFO BLOCK
   ========================================================================== */

function renderGeneralBlock() {
  const g = char.general;

  // Regular text fields (editable inline in edit mode)
  const textFields = [
    ['profession', 'Профессия'],
    ['rank',       'Ранг'],
    ['thrones',    'Троны'],
    ['experience', 'Опыт'],
  ];

  return `
    <div class="block">
      <div class="block__title">\u2629 Общее \u2629</div>
      <div class="general-info">

        <img class="portrait" src="${g.portrait}" alt="Портрет" onerror="imgFallback(this)">

        ${textFields.map(([key, label]) => `
          <div class="info-row">
            <span class="info-row__label">${label}:</span>
            ${editMode
              ? `<span class="info-row__value editable"
                       data-field="general.${key}"
                       data-value="${escHtml(g[key])}">${escHtml(g[key])}</span>`
              : `<span class="info-row__value">${escHtml(g[key])}</span>`
            }
          </div>
        `).join('')}

        ${renderWoundsRow(g)}
        ${renderSliderRow('insanity',   'Безумие',  g.insanity,   0, 99)}
        ${renderSliderRow('corruption', 'Порча',    g.corruption, 0, 99)}
        ${renderFateRow(g)}
      </div>
    </div>`;
}

/* --- Wounds row (slider min=-7, max=maxWounds) --- */

function renderWoundsRow(g) {
  const maxWounds = parseInt(g.wounds) || 21;
  const current   = g.currentWounds !== undefined ? parseInt(g.currentWounds) : maxWounds;

  if (editMode) {
    return `
      <div class="slider-row">
        <div class="slider-row__header">
          <span class="slider-row__label">Раны:</span>
          <span class="slider-row__value" id="val-wounds">${current}</span>
          <span class="slider-row__label" style="color:#555">/ ${maxWounds}</span>
        </div>
        <input type="range" min="-7" max="${maxWounds}" value="${current}"
               oninput="document.getElementById('val-wounds').textContent=this.value"
               onchange="saveField('general.currentWounds', this.value)">
      </div>`;
  }

  return `
    <div class="info-row">
      <span class="info-row__label">Раны:</span>
      <span class="info-row__value">${current} / ${maxWounds}</span>
    </div>`;
}

/* --- Generic slider row (insanity, corruption) --- */

function renderSliderRow(field, label, value, min, max) {
  const val = parseInt(value) || 0;

  if (editMode) {
    return `
      <div class="slider-row">
        <div class="slider-row__header">
          <span class="slider-row__label">${label}:</span>
          <span class="slider-row__value" id="val-${field}">${val}</span>
        </div>
        <input type="range" min="${min}" max="${max}" value="${val}"
               oninput="document.getElementById('val-${field}').textContent=this.value"
               onchange="saveField('general.${field}', this.value)">
      </div>`;
  }

  return `
    <div class="info-row">
      <span class="info-row__label">${label}:</span>
      <span class="info-row__value">${val}</span>
    </div>`;
}

/* --- Fate points row (number input in edit mode) --- */

function renderFateRow(g) {
  const val = g.fate || '0';

  if (editMode) {
    return `
      <div class="info-row">
        <span class="info-row__label">Судьба:</span>
        <input type="number" class="fate-input" value="${val}" min="0" max="99"
               onchange="saveField('general.fate', this.value)">
      </div>`;
  }

  return `
    <div class="info-row">
      <span class="info-row__label">Судьба:</span>
      <span class="info-row__value">${val}</span>
    </div>`;
}

/* ==========================================================================
   CHARACTERISTICS BLOCK
   ========================================================================== */

function renderCharacteristicsBlock() {
  const c = char.characteristics;
  return `
    <div class="block">
      <div class="block__title">\u2629 Характеристики \u2629</div>
      <div class="chars-grid">
        ${Object.entries(c).map(([key, val]) => `
          <div class="char-cell">
            <div class="char-cell__label">${key}</div>
            <div class="char-cell__value ${editMode ? 'editable' : ''}"
                 ${editMode ? `data-field="characteristics.${key}" data-value="${val}"` : ''}>${val}</div>
          </div>
        `).join('')}
      </div>
    </div>`;
}

/* ==========================================================================
   LIST BLOCK (skills, talents, psychic)
   ========================================================================== */

function renderListBlock(charKey, title, dbCategory) {
  const names   = char[charKey] || [];
  const entries = names.map(name => {
    const dbEntry = (db[dbCategory] || []).find(e => e.name === name);
    return dbEntry || { name, image: '', description: 'Не найдено в базе' };
  });

  return `
    <div class="block">
      <div class="block__title">
        \u2629 ${title} \u2629
        ${editMode
          ? `<button class="btn btn--small" onclick="openAddPicker('${charKey}','${dbCategory}')">+ Добавить</button>`
          : ''}
      </div>
      <div class="entry-list" id="list-${charKey}">
        ${entries.map((e, i) => `
          <div class="entry-row" onclick="openEntryModal('${dbCategory}','${escAttr(e.name)}')">
            <img class="entry-row__img" src="${e.image}" onerror="imgFallback(this)">
            <span class="entry-row__name">${e.name}</span>
            ${editMode
              ? `<span class="entry-row__remove" title="Убрать"
                       onclick="event.stopPropagation(); removeEntry('${charKey}',${i})">&times;</span>`
              : ''}
          </div>
        `).join('')}
        ${entries.length === 0 ? '<div style="color:#666;padding:8px">Пусто</div>' : ''}
      </div>
    </div>`;
}

/* ==========================================================================
   ICON BLOCK (weapons, armor, items)
   ========================================================================== */

function gearStatsLineFor(charKey, ref) {
  if (!ref) return '';
  if (charKey === 'weapons') {
    const parts = [];
    if (ref.damage)      parts.push(`Урон ${ref.damage}`);
    if (ref.penetration != null) parts.push(`Пен ${ref.penetration}`);
    if (ref.range)       parts.push(ref.range);
    if (ref.clip)        parts.push(`клип ${ref.clip}`);
    if (ref.special && ref.special !== '---') parts.push(ref.special);
    return parts.join(' · ');
  }
  if (charKey === 'armor') {
    const parts = [];
    if (ref.ap != null) parts.push(`AP ${ref.ap}`);
    if (ref.locations)  parts.push(ref.locations);
    if (ref.weight)     parts.push(ref.weight);
    return parts.join(' · ');
  }
  const parts = [];
  if (ref.price)        parts.push(`${ref.price} тр`);
  if (ref.availability) parts.push(ref.availability);
  if (ref.weight)       parts.push(ref.weight);
  return parts.join(' · ');
}

function lookupGearRef(charKey, name) {
  if (charKey === 'weapons' && weaponsRef) {
    for (const g of weaponsRef) {
      for (const w of [...(g.ranged||[]), ...(g.melee||[])]) if (w.name === name) return w;
    }
  } else if (charKey === 'armor' && equipRef) {
    for (const g of equipRef) for (const a of (g.armor||[])) if (a.name === name) return a;
  } else if (charKey === 'items' && equipRef) {
    for (const g of equipRef) for (const c of PICKER_GEAR_CATS) for (const i of (g[c]||[])) if (i.name === name) return i;
  }
  return null;
}

function renderIconBlock(charKey, title, dbCategory) {
  const names = char[charKey] || [];

  return `
    <div class="block">
      <div class="block__title">
        \u2629 ${title} \u2629
        ${editMode
          ? `<button class="btn btn--small" onclick="openAddPicker('${charKey}','${dbCategory}')">+ Добавить</button>`
          : ''}
      </div>
      <div class="entry-list" id="list-${charKey}">
        ${names.map((name, i) => {
          const ref = lookupGearRef(charKey, name);
          const stats = gearStatsLineFor(charKey, ref);
          return `
          <div class="entry-row entry-row--gear" onclick="openEntryModal('${dbCategory}','${escAttr(name)}')">
            <div class="entry-row__body">
              <span class="entry-row__name">${name}</span>
              ${stats ? `<span class="entry-row__stats">${stats}</span>` : ''}
            </div>
            ${editMode
              ? `<span class="entry-row__remove" title="Убрать"
                       onclick="event.stopPropagation(); removeEntry('${charKey}',${i})">&times;</span>`
              : ''}
          </div>`;
        }).join('')}
        ${names.length === 0 ? '<div style="color:#666;padding:8px">Пусто</div>' : ''}
      </div>
    </div>`;
}

/* ==========================================================================
   EQUIPMENT SLOTS
   ========================================================================== */

const SLOT_NAMES = [
  'голова',    'лс1', 'пс1',
  'левая рука','торс','правая рука',
  'лс2',      'ноги','пс2',
  'лс3',      'стопы','пс3',
];

const SLOT_LABELS = {
  'голова': 'Голова', 'лс1': 'ЛС1', 'пс1': 'ПС1',
  'левая рука': 'Л.Рука', 'торс': 'Торс', 'правая рука': 'П.Рука',
  'лс2': 'ЛС2', 'ноги': 'Ноги', 'пс2': 'ПС2',
  'лс3': 'ЛС3', 'стопы': 'Стопы', 'пс3': 'ПС3',
};

function renderSlotsBlock() {
  const slots = char.slots || {};
  return `
    <div class="block">
      <div class="block__title">\u2629 Экипировка \u2629</div>
      <div class="slot-grid">
        ${SLOT_NAMES.map(name => {
          const filled  = slots[name];
          const onClick = editMode ? `onclick="openSlotMenu('${name}')"` : '';
          if (filled) {
            const dbEntry = (db[filled.type] || []).find(e => e.name === filled.name);
            const img = dbEntry ? dbEntry.image : '';
            return `
              <div class="slot slot--filled" ${onClick} title="${escAttr(filled.name)}">
                <img src="${img}" onerror="imgFallback(this)">
                <span class="slot__label">${SLOT_LABELS[name]}</span>
              </div>`;
          }
          return `
            <div class="slot" ${onClick}>
              <span class="slot__label">${SLOT_LABELS[name]}</span>
            </div>`;
        }).join('')}
      </div>
    </div>`;
}

/* ==========================================================================
   NOTES BLOCK
   ========================================================================== */

function renderNotesBlock() {
  const notes = escHtml(char.notes || '');
  return `
    <div class="block">
      <div class="block__title">\u2629 Заметки \u2629</div>
      ${editMode
        ? `<div class="notes-box" contenteditable="true" id="notesBox">${notes}</div>`
        : `<div class="notes-box">${notes}</div>`
      }
    </div>`;
}

/* ==========================================================================
   EVENT BINDING
   ========================================================================== */

function bindEvents() {
  // Inline editing for text fields and characteristics (edit mode only)
  if (editMode) {
    document.querySelectorAll('.editable').forEach(el => {
      el.addEventListener('click', () => startInlineEdit(el));
    });

    // Notes auto-save
    const notesBox = document.getElementById('notesBox');
    if (notesBox) {
      let timer;
      notesBox.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => save({ notes: notesBox.innerText }), 800);
      });
    }
  }
}

/* --- Inline text edit (click on value) --- */

function startInlineEdit(el) {
  if (el.querySelector('input')) return;
  const field = el.dataset.field;
  const value = el.dataset.value;

  const input = document.createElement('input');
  input.type  = 'text';
  input.value = value;
  el.textContent = '';
  el.appendChild(input);
  input.focus();
  input.select();

  const finish = async () => {
    const newVal = input.value.trim();
    el.textContent   = newVal;
    el.dataset.value = newVal;

    const keys = field.split('.');
    let patch = {}, ref = patch;
    for (let i = 0; i < keys.length - 1; i++) { ref[keys[i]] = {}; ref = ref[keys[i]]; }
    ref[keys[keys.length - 1]] = newVal;

    await save(patch);

    if (field === 'general.name') {
      document.querySelector('.header__title').textContent = `\u2629 ${newVal.toUpperCase()} \u2629`;
    }
  };

  input.addEventListener('blur', finish);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter')  input.blur();
    if (e.key === 'Escape') { el.textContent = value; el.dataset.value = value; }
  });
}

/* ==========================================================================
   GLOBAL WINDOW FUNCTIONS (called from inline onclick)
   ========================================================================== */

/* --- Save a single nested field without full rerender --- */
window.saveField = async function (field, value) {
  const keys = field.split('.');
  let patch = {}, ref = patch;
  for (let i = 0; i < keys.length - 1; i++) { ref[keys[i]] = {}; ref = ref[keys[i]]; }
  ref[keys[keys.length - 1]] = value;
  await save(patch);
};

/* --- Remove item from character list --- */
window.removeEntry = async function (charKey, index) {
  const list = [...(char[charKey] || [])];
  list.splice(index, 1);
  await save({ [charKey]: list });
  rerender();
};

/* --- Add item to character (legacy, still used by code) --- */
window.addEntry = async function (charKey, name) {
  const list = [...(char[charKey] || []), name];
  await save({ [charKey]: list });
  closeModal();
  rerender();
};

/* ==========================================================================
   FULLSCREEN PICKER — выбор умений/талантов/психосил/снаряжения
   (Полноэкранный аналог шага мастера создания персонажа)
   ========================================================================== */

const PICKER_GEAR_CATS = ['ammo','clothing','tools','substances','services','cybernetics','implants','servitors'];
const PICKER_CAT_LABELS = { ammo:'Боеприпасы', clothing:'Одежда', tools:'Инструменты', substances:'Вещества', services:'Услуги', cybernetics:'Кибернетика', implants:'Импланты', servitors:'Сервиторы' };

let pickerState = {
  charKey: '',
  weaponMode: 'ranged',
  gearCat: 'tools',
  psyTab: 'minor',
  psyDiscipline: null,
  source: null,
  filter: '',
  dirty: false,
};

function mergeCustomLibIntoRefs() {
  if (!customLib) return;
  if (weaponsRef && !weaponsRef.find(g => g.name === 'Свои')) {
    weaponsRef.push({
      name: 'Свои',
      ranged: customLib.weapons?.ranged || [],
      melee:  customLib.weapons?.melee  || [],
      _custom: true,
    });
  }
  if (equipRef && !equipRef.find(g => g.name === 'Свои')) {
    const g = { name: 'Свои', armor: customLib.armor || [], _custom: true };
    PICKER_GEAR_CATS.forEach(c => { g[c] = customLib.gear?.[c] || []; });
    equipRef.push(g);
  }
}

window.openAddPicker = function (charKey /* dbCategory ignored, derived from charKey */) {
  pickerState = {
    charKey,
    weaponMode: 'ranged',
    gearCat: 'tools',
    psyTab: 'minor',
    psyDiscipline: psychicDiscsRef?.[0]?.name || null,
    source: null,
    filter: '',
    dirty: false,
  };
  document.querySelector('.modal-content')?.classList.add('modal-content--full');
  showModal(renderPicker());
};

function refreshPicker() {
  const body = document.getElementById('modalBody');
  if (body) body.innerHTML = renderPicker();
}

function pickerTitle() {
  return {
    skills: 'Умения', talents: 'Таланты',
    minorPsychic: 'Малые психосилы', psychic: 'Психосилы (дисциплины)',
    weapons: 'Оружие', armor: 'Броня', items: 'Снаряжение',
  }[pickerState.charKey] || 'Выбор';
}

function isOwned(name) {
  return (char[pickerState.charKey] || []).includes(name);
}

function getPickerItems() {
  const k = pickerState.charKey;
  const fLower = (pickerState.filter || '').toLowerCase().trim();
  const matches = it => {
    if (!fLower) return true;
    const text = ((it.name || '') + ' ' + (it.description || '')).toLowerCase();
    return text.includes(fLower);
  };

  if (k === 'skills') {
    const names = Object.keys(skillDescs);
    return { items: names.map(n => ({ name: n, description: skillDescs[n] })).filter(matches) };
  }
  if (k === 'talents') {
    const names = Object.keys(talentDescs);
    return { items: names.map(n => ({ name: n, description: talentDescs[n] })).filter(matches) };
  }
  if (k === 'minorPsychic') {
    return { items: (minorPsychicRef?.powers || []).filter(matches) };
  }
  if (k === 'psychic') {
    if (pickerState.psyTab === 'minor') {
      return { items: (minorPsychicRef?.powers || []).filter(matches) };
    }
    const disc = psychicDiscsRef?.find(d => d.name === pickerState.psyDiscipline);
    return { items: (disc?.powers || []).filter(matches) };
  }
  if (k === 'weapons') {
    if (!pickerState.source || !weaponsRef.find(g => g.name === pickerState.source)) {
      pickerState.source = weaponsRef[0]?.name;
    }
    const grp = weaponsRef.find(g => g.name === pickerState.source);
    return { items: (grp?.[pickerState.weaponMode] || []).filter(matches), groups: weaponsRef };
  }
  if (k === 'armor') {
    const groups = equipRef.filter(g => (g.armor || []).length || g._custom);
    if (!pickerState.source || !groups.find(g => g.name === pickerState.source)) pickerState.source = groups[0]?.name;
    const grp = groups.find(g => g.name === pickerState.source);
    return { items: (grp?.armor || []).filter(matches), groups };
  }
  // items (gear)
  const groups = equipRef.filter(g => (g[pickerState.gearCat] || []).length || g._custom);
  if (!pickerState.source || !groups.find(g => g.name === pickerState.source)) pickerState.source = groups[0]?.name;
  const grp = groups.find(g => g.name === pickerState.source);
  return { items: (grp?.[pickerState.gearCat] || []).filter(matches), groups };
}

function pickerStatsLine(it) {
  const k = pickerState.charKey;
  if (k === 'weapons') {
    const parts = [];
    if (it.damage)      parts.push(`Урон ${it.damage}`);
    if (it.penetration != null) parts.push(`Пен ${it.penetration}`);
    if (it.range)       parts.push(it.range);
    if (it.clip)        parts.push(`клип ${it.clip}`);
    if (it.special && it.special !== '---') parts.push(it.special);
    return parts.join(' · ');
  }
  if (k === 'armor') {
    const parts = [];
    if (it.ap != null) parts.push(`AP ${it.ap}`);
    if (it.locations)  parts.push(it.locations);
    if (it.weight)     parts.push(it.weight);
    return parts.join(' · ');
  }
  if (k === 'items') {
    const parts = [];
    if (it.price)        parts.push(`${it.price} тр`);
    if (it.availability) parts.push(it.availability);
    if (it.weight)       parts.push(it.weight);
    return parts.join(' · ');
  }
  if (k === 'minorPsychic' || k === 'psychic') {
    const parts = [];
    if (it.threshold != null) parts.push(`Порог ${it.threshold}`);
    if (it.time)   parts.push(it.time);
    if (it.range)  parts.push(it.range);
    if (it.sustain && it.sustain !== 'Нет') parts.push(`Поддержание: ${it.sustain}`);
    return parts.join(' · ');
  }
  // skills/talents: show short description preview
  if (it.description) return it.description.slice(0, 140) + (it.description.length > 140 ? '…' : '');
  return '';
}

function findOwnedRef(name) {
  const k = pickerState.charKey;
  if (k === 'weapons' && weaponsRef) {
    for (const g of weaponsRef) {
      for (const w of [...(g.ranged||[]), ...(g.melee||[])]) if (w.name === name) return w;
    }
  } else if (k === 'armor' && equipRef) {
    for (const g of equipRef) for (const a of (g.armor||[])) if (a.name === name) return a;
  } else if (k === 'items' && equipRef) {
    for (const g of equipRef) for (const c of PICKER_GEAR_CATS) for (const i of (g[c]||[])) if (i.name === name) return i;
  } else if (k === 'minorPsychic' && minorPsychicRef) {
    return (minorPsychicRef.powers || []).find(p => p.name === name);
  } else if (k === 'psychic' && psychicDiscsRef) {
    for (const d of psychicDiscsRef) { const p = (d.powers||[]).find(p=>p.name===name); if (p) return p; }
    return (minorPsychicRef?.powers || []).find(p => p.name === name);
  }
  return null;
}

function renderPicker() {
  const k = pickerState.charKey;
  const { items, groups } = getPickerItems();
  const owned = char[k] || [];

  const summaryHtml = `
    <div class="wiz-summary" style="margin-bottom:12px">
      <div class="wiz-summary__head">Сейчас выбрано (${owned.length})</div>
      ${owned.length === 0
        ? '<div style="color:#666;font-size:19px">Ничего не выбрано — отмечай галочками ниже.</div>'
        : `<div class="wiz-sum-group">${owned.map(n => {
            const ref = findOwnedRef(n);
            const stats = ref ? pickerStatsLine(ref) : '';
            return `<span class="wiz-sum-chip" title="${escAttr(stats)}" onclick="pickToggle('${escAttr(n)}')" style="cursor:pointer">${n} <span style="opacity:.6;margin-left:6px">×</span></span>`;
          }).join('')}</div>`}
    </div>`;

  let subChips = '';
  if (k === 'weapons') {
    subChips = `
      <a class="wiz-lib-chip ${pickerState.weaponMode==='ranged'?'wiz-lib-chip--active':''}" onclick="pickSetMode('ranged')">Дальнобойное</a>
      <a class="wiz-lib-chip ${pickerState.weaponMode==='melee'?'wiz-lib-chip--active':''}" onclick="pickSetMode('melee')">Ближнее</a>
    `;
  } else if (k === 'items') {
    subChips = PICKER_GEAR_CATS
      .filter(c => equipRef.some(g => (g[c]||[]).length || g._custom))
      .map(c => `<a class="wiz-lib-chip ${c===pickerState.gearCat?'wiz-lib-chip--active':''}" onclick="pickSetGearCat('${c}')">${PICKER_CAT_LABELS[c]}</a>`)
      .join('');
  } else if (k === 'psychic') {
    subChips = `
      <a class="wiz-lib-chip ${pickerState.psyTab==='minor'?'wiz-lib-chip--active':''}" onclick="pickSetPsyTab('minor')">Малые</a>
      <a class="wiz-lib-chip ${pickerState.psyTab==='discipline'?'wiz-lib-chip--active':''}" onclick="pickSetPsyTab('discipline')">Дисциплины</a>
    `;
    if (pickerState.psyTab === 'discipline') {
      subChips += `<span style="opacity:.4;padding:0 6px">|</span>`;
      subChips += psychicDiscsRef.map(d => `<a class="wiz-lib-chip ${d.name===pickerState.psyDiscipline?'wiz-lib-chip--active':''}" onclick="pickSetPsyDiscipline('${escAttr(d.name)}')">${d.name}</a>`).join('');
    }
  }

  const sourceChips = (groups || []).map(g => `
    <a class="wiz-lib-chip ${g.name===pickerState.source?'wiz-lib-chip--active':''}" onclick="pickSetSource('${escAttr(g.name)}')">${g.name}</a>
  `).join('');

  const isCustomSource = pickerState.source === 'Свои';
  const rows = items.map(it => {
    const yes = isOwned(it.name);
    const stats = pickerStatsLine(it);
    const actions = isCustomSource ? `
      <td style="width:80px;text-align:right;white-space:nowrap">
        <span class="pick-action" title="Переименовать" onclick="event.stopPropagation();pickEditCustom('${escAttr(it.name)}')">✎</span>
        <span class="pick-action pick-action--del" title="Удалить" onclick="event.stopPropagation();pickDeleteCustom('${escAttr(it.name)}')">×</span>
      </td>` : '';
    return `
      <tr style="cursor:pointer" onclick="pickToggle('${escAttr(it.name)}')">
        <td style="width:40px"><input type="checkbox" ${yes?'checked':''} onclick="event.stopPropagation();pickToggle('${escAttr(it.name)}')"></td>
        <td>
          <div style="color:${yes?'#7fc97f':'#d4af37'};font-weight:600">${it.name}</div>
          ${stats ? `<div style="color:#888;font-size:17px;margin-top:2px">${stats}</div>` : ''}
        </td>
        ${actions}
      </tr>`;
  }).join('');

  const showCustom = ['weapons','armor','items'].includes(k);
  const customBlock = showCustom ? `
    <div class="wiz-custom-block" style="margin-top:14px">
      <h4>Добавить своё в библиотеку</h4>
      <div style="display:flex;gap:6px">
        <input id="pickCustomInput" placeholder="Название предмета..." style="flex:1;background:#0a0606;color:#d4af37;border:1px solid #4a3520;border-radius:4px;padding:8px;font-size:19px"
               onkeydown="if(event.key==='Enter'){pickAddCustom(this.value);this.value='';}">
        <button class="btn btn--small" onclick="(function(){var i=document.getElementById('pickCustomInput');pickAddCustom(i.value);i.value='';})()">+ Добавить</button>
      </div>
    </div>` : '';

  return `
    <div class="wiz-lib">
      <div class="wiz-lib-header">
        <h2 style="color:#d4af37;font-size:30px">${pickerTitle()} <span style="opacity:.5;font-size:20px">— выбрано ${owned.length}</span></h2>
        <input class="wiz-lib-filter" placeholder="🔍 поиск..." value="${escAttr(pickerState.filter)}" oninput="pickSetFilter(this.value)">
      </div>

      ${summaryHtml}

      ${subChips ? `<div class="wiz-lib-chips">${subChips}</div>` : ''}
      ${sourceChips ? `<div class="wiz-lib-chips">${sourceChips}</div>` : ''}

      <div style="flex:1;overflow-y:auto;border:1px solid #4a3520;border-radius:4px;background:rgba(0,0,0,.3)">
        <table class="admin-table" style="margin:0">
          <tbody>${rows || '<tr><td style="text-align:center;color:#666;padding:14px">Ничего не найдено</td></tr>'}</tbody>
        </table>
      </div>

      ${customBlock}

      <div style="margin-top:14px;text-align:right">
        <button class="btn" onclick="pickClose()">Готово</button>
      </div>
    </div>`;
}

window.pickSetMode    = function (m) { pickerState.weaponMode = m; refreshPicker(); };
window.pickSetGearCat = function (c) { pickerState.gearCat = c; pickerState.source = null; refreshPicker(); };
window.pickSetPsyTab  = function (t) { pickerState.psyTab = t; refreshPicker(); };
window.pickSetPsyDiscipline = function (n) { pickerState.psyDiscipline = n; refreshPicker(); };
window.pickSetSource  = function (s) { pickerState.source = s; refreshPicker(); };
window.pickSetFilter  = function (v) {
  pickerState.filter = v;
  refreshPicker();
  const inp = document.querySelector('input.wiz-lib-filter');
  if (inp) { inp.focus(); inp.setSelectionRange(v.length, v.length); }
};

window.pickToggle = async function (name) {
  const k = pickerState.charKey;
  const arr = [...(char[k] || [])];
  const idx = arr.indexOf(name);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(name);
  char = await api.updateCharacter(char.id, { [k]: arr });
  pickerState.dirty = true;
  refreshPicker();
};

window.pickAddCustom = async function (name) {
  name = (name || '').trim();
  if (!name) return;
  const k = pickerState.charKey;
  // Persist to custom library
  let kind, subKind, category;
  if (k === 'weapons') { kind = 'weapons'; subKind = pickerState.weaponMode; }
  else if (k === 'armor') { kind = 'armor'; }
  else { kind = 'gear'; category = pickerState.gearCat; }
  try { await api.addCustomItem({ kind, subKind, category, item: { name } }); } catch (e) { console.warn(e); }
  // Add to local refs
  if (k === 'weapons') {
    let g = weaponsRef.find(x => x.name === 'Свои');
    if (!g) { g = { name: 'Свои', ranged: [], melee: [], _custom: true }; weaponsRef.push(g); }
    if (!g[subKind].some(i => i.name === name)) g[subKind].push({ name });
    pickerState.source = 'Свои';
  } else if (k === 'armor') {
    let g = equipRef.find(x => x.name === 'Свои');
    if (!g) { g = { name: 'Свои', armor: [], _custom: true }; PICKER_GEAR_CATS.forEach(c => g[c] = []); equipRef.push(g); }
    if (!g.armor.some(i => i.name === name)) g.armor.push({ name });
    pickerState.source = 'Свои';
  } else {
    let g = equipRef.find(x => x.name === 'Свои');
    if (!g) { g = { name: 'Свои', armor: [], _custom: true }; PICKER_GEAR_CATS.forEach(c => g[c] = []); equipRef.push(g); }
    if (!g[category]) g[category] = [];
    if (!g[category].some(i => i.name === name)) g[category].push({ name });
    pickerState.source = 'Свои';
  }
  // Auto-add to character
  const arr = [...(char[k] || [])];
  if (!arr.includes(name)) {
    arr.push(name);
    char = await api.updateCharacter(char.id, { [k]: arr });
    pickerState.dirty = true;
  }
  toast(`Добавлено: ${name}`);
  refreshPicker();
};

function customBucketRefs() {
  const k = pickerState.charKey;
  if (k === 'weapons') {
    const g = weaponsRef.find(x => x.name === 'Свои');
    return { bucket: g?.[pickerState.weaponMode], kind: 'weapons', subKind: pickerState.weaponMode };
  }
  if (k === 'armor') {
    const g = equipRef.find(x => x.name === 'Свои');
    return { bucket: g?.armor, kind: 'armor' };
  }
  if (k === 'items') {
    const g = equipRef.find(x => x.name === 'Свои');
    return { bucket: g?.[pickerState.gearCat], kind: 'gear', category: pickerState.gearCat };
  }
  return { bucket: null };
}

window.pickEditCustom = async function (oldName) {
  const newName = prompt('Новое название:', oldName);
  if (newName == null) return;
  const trimmed = newName.trim();
  if (!trimmed || trimmed === oldName) return;
  const { bucket, kind, subKind, category } = customBucketRefs();
  if (!bucket) return;
  if (bucket.some(i => i.name === trimmed)) return toast('Такое название уже есть');
  try {
    await api.renameCustomItem({ kind, subKind, category, oldName, newName: trimmed });
  } catch (e) { return toast('Ошибка: ' + e.message); }
  const it = bucket.find(i => i.name === oldName);
  if (it) it.name = trimmed;
  // Update character if it had the old name
  const k = pickerState.charKey;
  if ((char[k] || []).includes(oldName)) {
    const arr = (char[k] || []).map(n => n === oldName ? trimmed : n);
    char = await api.updateCharacter(char.id, { [k]: arr });
    pickerState.dirty = true;
  }
  toast('Переименовано');
  refreshPicker();
};

window.pickDeleteCustom = async function (name) {
  if (!confirm(`Удалить «${name}» из библиотеки?`)) return;
  const { bucket, kind, subKind, category } = customBucketRefs();
  if (!bucket) return;
  try {
    await api.deleteCustomItem({ kind, subKind, category, name });
  } catch (e) { return toast('Ошибка: ' + e.message); }
  const idx = bucket.findIndex(i => i.name === name);
  if (idx >= 0) bucket.splice(idx, 1);
  // Also remove from current character if selected
  const k = pickerState.charKey;
  if ((char[k] || []).includes(name)) {
    const arr = (char[k] || []).filter(n => n !== name);
    char = await api.updateCharacter(char.id, { [k]: arr });
    pickerState.dirty = true;
  }
  toast('Удалено');
  refreshPicker();
};

window.pickClose = function () {
  closeModal();
  if (pickerState.dirty) rerender();
};

/* --- Finders in reference data --- */
function findMinorPsychicPower(name) {
  if (!minorPsychicRef || !minorPsychicRef.powers) return null;
  return minorPsychicRef.powers.find(p => p.name === name) || null;
}

function findPsychicDiscPower(name) {
  if (!psychicDiscsRef) return null;
  for (const disc of psychicDiscsRef) {
    const p = (disc.powers || []).find(p => p.name === name);
    if (p) return { discipline: disc.name, power: p };
  }
  return null;
}

function findWeaponInRef(name) {
  if (!weaponsRef) return null;
  for (const src of weaponsRef) {
    for (const w of (src.ranged || [])) {
      if (w.name === name) return { kind: 'ranged', weapon: w };
    }
    for (const w of (src.melee || [])) {
      if (w.name === name) return { kind: 'melee', weapon: w };
    }
  }
  return null;
}

/* --- Render weapon stats rows --- */
function weaponParamRows(w) {
  const fields = [
    ['category','Категория'], ['class','Класс'], ['range','Дистанция'],
    ['rof','СО'], ['damage','Урон'], ['penetration','Бронебойность'],
    ['clip','Магазин'], ['reload','Перезарядка'], ['special','Особые'],
    ['weight','Вес'], ['price','Цена'], ['availability','Доступность'],
  ];
  return fields
    .filter(([k]) => w[k] !== undefined && w[k] !== null && w[k] !== '')
    .map(([k, label]) => `
      <div class="modal-param">
        <span class="modal-param__label">${label}:</span>
        <span class="modal-param__value">${w[k]}</span>
      </div>`)
    .join('');
}

/* --- Open info modal for a database entry --- */
window.openEntryModal = function (dbCategory, name) {

  /* ---- Minor Psychic powers ---- */
  if (dbCategory === 'minorPsychic') {
    const p = findMinorPsychicPower(name);
    if (p) {
      showModal(`
        <h2 style="font-family:'Exo 2',sans-serif;color:#d4af37;margin-bottom:10px">${p.name}</h2>
        <div style="color:#aaa;font-size:20px;margin-bottom:4px">Малая психосила</div>
        <div class="modal-param"><span class="modal-param__label">Порог:</span><span class="modal-param__value">${p.threshold}</span></div>
        <div class="modal-param"><span class="modal-param__label">Время:</span><span class="modal-param__value">${p.time}</span></div>
        <div class="modal-param"><span class="modal-param__label">Поддержание:</span><span class="modal-param__value">${p.sustain}</span></div>
        <div class="modal-param"><span class="modal-param__label">Дистанция:</span><span class="modal-param__value">${p.range}</span></div>
        <div class="modal-desc" style="white-space:pre-wrap;margin-top:10px">${p.description || ''}</div>
      `);
      return;
    }
    // fallback to db
  }

  /* ---- Discipline Psychic powers ---- */
  if (dbCategory === 'psychic') {
    const found = findPsychicDiscPower(name);
    if (found) {
      const { discipline, power: p } = found;
      showModal(`
        <h2 style="font-family:'Exo 2',sans-serif;color:#d4af37;margin-bottom:4px">${p.name}</h2>
        <div style="color:#aaa;font-size:20px;margin-bottom:10px">Дисциплина: ${discipline}</div>
        <div class="modal-param"><span class="modal-param__label">Порог:</span><span class="modal-param__value">${p.threshold}</span></div>
        <div class="modal-param"><span class="modal-param__label">Время:</span><span class="modal-param__value">${p.time}</span></div>
        <div class="modal-param"><span class="modal-param__label">Поддержание:</span><span class="modal-param__value">${p.sustain}</span></div>
        <div class="modal-param"><span class="modal-param__label">Дистанция:</span><span class="modal-param__value">${p.range}</span></div>
        <div class="modal-desc" style="white-space:pre-wrap;margin-top:10px">${p.description || ''}</div>
      `);
      return;
    }
    // fallback to db
  }

  /* ---- Weapons ---- */
  if (dbCategory === 'weapons') {
    const found = findWeaponInRef(name);
    if (found) {
      const { weapon: w } = found;
      showModal(`
        <h2 style="font-family:'Exo 2',sans-serif;color:#d4af37;margin-bottom:10px">${w.name}</h2>
        ${weaponParamRows(w)}
      `);
      return;
    }
    // fallback to db
  }

  /* ---- Skills ---- */
  if (dbCategory === 'skills') {
    const base = name.replace(/\s*\+\d+$/, '').trim();
    const desc = skillDescs[base] || skillDescs[name] || '';
    showModal(`
      <h2 style="font-family:'Exo 2',sans-serif;color:#d4af37;margin-bottom:10px">${name}</h2>
      <div class="modal-desc" style="white-space:pre-wrap">${desc || 'Описание не найдено'}</div>
    `);
    return;
  }

  /* ---- Talents ---- */
  if (dbCategory === 'talents') {
    const base = name.replace(/\s*\([^)]*\)$/, '').trim();
    const desc = talentDescs[base] || talentDescs[name] || '';
    showModal(`
      <h2 style="font-family:'Exo 2',sans-serif;color:#d4af37;margin-bottom:10px">${name}</h2>
      <div class="modal-desc" style="white-space:pre-wrap">${desc || 'Описание не найдено'}</div>
    `);
    return;
  }

  /* ---- Fallback: old database.json lookup ---- */
  const entry = (db[dbCategory] || []).find(e => e.name === name);
  if (!entry) return;

  const paramFields = {
    armor:  [['type','Тип'],['coverage','Покрытие'],['ap','ОБ'],['weight','Вес'],['price','Цена'],['availability','Доступность']],
  };
  const params = (paramFields[dbCategory] || []);

  showModal(`
    <div class="modal-header">
      <img src="${entry.image}" onerror="imgFallback(this)">
      <h2>${entry.name}</h2>
    </div>
    ${params.map(([k, label]) => entry[k] ? `
      <div class="modal-param">
        <span class="modal-param__label">${label}:</span>
        <span class="modal-param__value">${entry[k]}</span>
      </div>` : '').join('')}
    <div class="modal-desc">${entry.description || ''}</div>
  `);
};

/* --- Open slot assignment menu (edit mode only) --- */
window.openSlotMenu = function (slotName) {
  const equippable = [];
  for (const type of ['weapons', 'armor', 'items']) {
    for (const name of (char[type] || [])) {
      const entry = (db[type] || []).find(e => e.name === name);
      equippable.push({ type, name, image: entry ? entry.image : '' });
    }
  }
  const current = (char.slots || {})[slotName];

  showModal(`
    <h2 style="font-family:'Exo 2',sans-serif;color:#d4af37;margin-bottom:14px">
      Слот: ${SLOT_LABELS[slotName]}
    </h2>
    ${current ? `<p style="color:#999;margin-bottom:10px">Сейчас: <strong style="color:#d4af37">${current.name}</strong></p>` : ''}
    <div class="add-picker__dropdown">
      <div class="add-picker__option" onclick="assignSlot('${slotName}', null)">
        <span style="color:#999">\u2014 Очистить слот \u2014</span>
      </div>
      ${equippable.map(e => `
        <div class="add-picker__option" onclick="assignSlot('${slotName}','${e.type}','${escAttr(e.name)}')">
          <img src="${e.image}" onerror="imgFallback(this)">
          <span>${e.name}</span>
        </div>
      `).join('')}
    </div>
  `);
};

/* --- Assign item to slot --- */
window.assignSlot = async function (slotName, type, name) {
  const slots = { ...(char.slots || {}) };
  if (type && name) slots[slotName] = { type, name };
  else delete slots[slotName];
  await save({ slots });
  closeModal();
  rerender();
};

/* ==========================================================================
   HELPERS
   ========================================================================== */

async function save(patch) {
  char = await api.updateCharacter(char.id, patch);
  toast('Сохранено');
}

async function rerender() {
  const app = document.getElementById('app');
  await renderCharacter(app, char.id);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function escAttr(str) {
  return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}
