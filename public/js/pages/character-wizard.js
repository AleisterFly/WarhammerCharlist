/* ==========================================================================
   Character Wizard — пошаговое создание персонажа по рулбуку Dark Heresy
   5 стадий: Родной Мир → Характеристики → Профессия → XP/Экипировка → Биография
   ========================================================================== */

import { api } from '../api.js';

/* ---------- Constants ---------- */

const STAT_KEYS = ['WS', 'BS', 'STR', 'TH', 'AG', 'INT', 'PER', 'WP', 'FEL', 'INF'];
const STAT_LABELS = {
  WS: 'Боевые Навыки', BS: 'Баллистика', STR: 'Сила', TH: 'Выносливость',
  AG: 'Ловкость', INT: 'Интеллект', PER: 'Восприятие', WP: 'Сила Воли',
  FEL: 'Товарищество', INF: 'Влияние',
};

/* ---------- State ---------- */

let state = null;     // current wizard state
let refs  = null;     // cached reference data (worlds, classes, equipment, divination, classTalents)

function freshState(gameId) {
  return {
    gameId,
    step: 1,
    totalXP: 400,
    availableXP: 400,
    homeWorld: null,
    characteristics: Object.fromEntries(STAT_KEYS.map(k => [k, 25])),
    profession: null,
    purchases: { skills: [], talents: [] },
    minorPsychic: [],
    psychic: [],
    equipment: { weapons: [], armor: [], gear: [], thrones: 0 },
    gearInitialized: false,
    bio: {
      name: '', portrait: '', gender: '', age: '', build: '',
      skinColor: '', hairColor: '', eyeColor: '',
      divinationRoll: null, divinationQuote: '', divinationEffect: '',
      fate: 3, notes: '',
    },
  };
}

/* ---------- Public entry ---------- */

export async function openCharacterWizard(gameId) {
  state = freshState(gameId);
  if (!refs) {
    const [worldsData, classes, equipData, divData, classTalents, weaponsRef, equipRef, customLib, minorPsy, disciplines] = await Promise.all([
      api.getHomeWorlds(),
      api.getClasses(),
      api.getStartingEquipment(),
      api.getDivination(),
      api.getClassTalents(),
      api.getWeaponsReference(),
      api.getEquipmentReference(),
      api.getCustomItems(),
      api.getMinorPsychic(),
      api.getPsychicDisciplines(),
    ]);
    refs = {
      worlds: worldsData.worlds || [],
      classes,
      equipment: equipData.professions || [],
      divination: divData.entries || [],
      classTalents,
      weapons: weaponsRef || [],
      equip:   equipRef   || [],
      minorPsy: minorPsy.powers || [],
      disciplines: disciplines || [],
    };
    mergeCustomLibrary(customLib);
  }
  openXPSetupModal();
}

function openXPSetupModal() {
  showModal(`
    <h2 style="color:#d4af37;font-size:30px;margin-bottom:12px">Опыт персонажа</h2>
    <p style="color:#999;margin-bottom:16px;font-size:19px;line-height:1.5">
      Укажи <b>общий заработанный опыт</b> (определяет ранг и какие тиры умений/талантов открыты) и <b>опыт, доступный для траты</b> сейчас в мастере.
    </p>
    <div class="form-group">
      <label>Общий заработанный опыт</label>
      <input type="number" id="xpTotal" min="0" value="400" placeholder="напр. 400, 2500, 5000...">
    </div>
    <div class="form-group">
      <label>Опыт, доступный для траты сейчас</label>
      <input type="number" id="xpAvail" min="0" value="400">
    </div>
    <div style="text-align:right;margin-top:14px">
      <button class="btn" onclick="window.__xpStart()">Начать создание</button>
    </div>
  `);
  setTimeout(() => document.getElementById('xpTotal')?.focus(), 50);
  window.__xpStart = () => {
    const total = parseInt(document.getElementById('xpTotal').value, 10) || 0;
    const avail = parseInt(document.getElementById('xpAvail').value, 10) || 0;
    state.totalXP = total;
    state.availableXP = avail;
    closeModal();
    render();
  };
}

function parseTierStart(xpRange) {
  return parseInt(String(xpRange || '0').split('-')[0], 10) || 0;
}

function accessibleTiers() {
  return (state.profession?.tiers || []).filter(t => parseTierStart(t.xpRange) <= state.totalXP);
}

function currentTierName() {
  const acc = accessibleTiers();
  return acc[acc.length - 1]?.name || state.profession?.tiers?.[0]?.name || '1';
}

function getStepIds() {
  const ids = ['world', 'stats', 'prof', 'skills'];
  if (state.profession?.name === 'Имперский Псайкер') ids.push('psychic');
  ids.push('gear', 'bio');
  return ids;
}
const STEP_LABELS = {
  world: 'Родной Мир', stats: 'Характеристики', prof: 'Профессия',
  skills: 'Умения и Таланты', psychic: 'Психосилы', gear: 'Снаряжение', bio: 'Биография',
};

/* ---------- Dice helpers ---------- */

const d10  = () => 1 + Math.floor(Math.random() * 10);
const d100 = () => 1 + Math.floor(Math.random() * 100);
const roll2d10plus20 = () => d10() + d10() + 20;

function rangeContains(rangeStr, roll) {
  // "01-15" → [1,15];  "08" → [8,8];  "00" → 100
  const norm = s => (s === '00' ? 100 : parseInt(s, 10));
  const parts = String(rangeStr).split('-');
  const lo = norm(parts[0].trim());
  const hi = norm((parts[1] || parts[0]).trim());
  return roll >= lo && roll <= hi;
}

function findWorldByRoll(roll) {
  return refs.worlds.find(w => rangeContains(w.d100, roll));
}

function findDivinationByRoll(roll) {
  return refs.divination.find(e => rangeContains(e.roll, roll));
}

/* ---------- XP costs ---------- */

function totalSpentXP() {
  let total = 0;
  for (const p of state.purchases.skills)  total += p.cost || 0;
  for (const p of state.purchases.talents) total += p.cost || 0;
  return total;
}
function remainingXP() { return (state.availableXP || 0) - totalSpentXP(); }

/* ---------- Render dispatcher ---------- */

function render() {
  const app = document.getElementById('app');
  const ids = getStepIds();
  const total = ids.length;
  if (state.step > total) state.step = total;
  const id = ids[state.step - 1];
  const renderers = {
    world:   renderStep1,
    stats:   renderStep2,
    prof:    renderStep3,
    skills:  renderStep4Skills,
    psychic: renderStepPsychic,
    gear:    renderStep5Gear,
    bio:     renderStep6Bio,
  };
  const stepHtml = renderers[id]();

  app.innerHTML = `
    <div class="container container--narrow wiz">
      <div class="header">
        <h1 class="header__title">☩ Создание Аколита ☩</h1>
        <p class="header__sub">Шаг ${state.step} из ${total}</p>
      </div>

      <div class="wiz-steps">
        ${ids.map((sid, i) => {
          const n = i + 1;
          return `
            <div class="wiz-step ${n === state.step ? 'wiz-step--active' : ''} ${n < state.step ? 'wiz-step--done' : ''}">
              <span class="wiz-step__num">${n}</span>
              <span class="wiz-step__label">${STEP_LABELS[sid]}</span>
            </div>`;
        }).join('')}
      </div>

      <div class="block">${stepHtml}</div>

      <div class="wiz-nav">
        ${state.step > 1 ? `<button class="btn btn--ghost" onclick="wizBack()">← Назад</button>` : `<a class="btn btn--ghost" href="#/">Отмена</a>`}
        ${state.step < total
          ? `<button class="btn" onclick="wizNext()" ${canAdvance() ? '' : 'disabled style="opacity:.4;cursor:not-allowed"'}>Далее →</button>`
          : `<button class="btn" onclick="wizFinish()" ${state.bio.name ? '' : 'disabled style="opacity:.4;cursor:not-allowed"'}>✓ Создать персонажа</button>`}
      </div>
    </div>`;
}

function canAdvance() {
  const id = getStepIds()[state.step - 1];
  if (id === 'world')   return !!state.homeWorld;
  if (id === 'stats')   return STAT_KEYS.every(k => Number.isFinite(+state.characteristics[k]) && +state.characteristics[k] > 0);
  if (id === 'prof')    return !!state.profession;
  if (id === 'skills')  return remainingXP() >= 0;
  return true;
}

function finalStat(k) {
  const mod = state.homeWorld?.characteristicMods?.[k] || 0;
  return (+state.characteristics[k] || 0) + mod;
}

/* ==========================================================================
   Step 1 — Родной Мир
   ========================================================================== */

function renderStep1() {
  const sel = state.homeWorld;
  return `
    <div class="block__title">Стадия Первая: Родной Мир</div>
    <p class="wiz-help">Выбери мир происхождения вручную или брось d100 по таблице 1-1.</p>

    <div class="wiz-actions">
      <button class="btn btn--small" onclick="wizRollWorld()">🎲 Бросить d100</button>
    </div>

    <div class="wiz-grid">
      ${refs.worlds.map(w => `
        <div class="wiz-tile ${sel && sel.id === w.id ? 'wiz-tile--active' : ''}" onclick="wizPickWorld('${w.id}')">
          <div class="wiz-tile__d100">${w.d100}</div>
          <div class="wiz-tile__name">${w.name}</div>
          <div class="wiz-tile__sub">${(w.allowedProfessions || []).length} профессий</div>
        </div>
      `).join('')}
    </div>

    ${sel ? `
      <div class="wiz-detail">
        <h3>${sel.name}</h3>
        <p style="color:#aaa;margin:8px 0 14px">${sel.description}</p>
        ${sel.skills?.length ? `<div class="wiz-row"><b>Стартовые умения:</b> ${sel.skills.join(', ')}</div>` : ''}
        ${Object.keys(sel.characteristicMods || {}).length
          ? `<div class="wiz-row"><b>Модификаторы:</b> ${Object.entries(sel.characteristicMods).map(([k,v]) => `${STAT_LABELS[k] || k} ${v>=0?'+':''}${v}`).join(', ')}</div>`
          : ''}
        <div class="wiz-row"><b>Доступные профессии:</b> ${(sel.allowedProfessions || []).join(', ')}</div>
        <h4 style="margin-top:14px;color:#d4af37">Особенности</h4>
        <ul style="margin:8px 0 0 22px;color:#bbb">
          ${(sel.traits || []).map(t => `
            <li style="margin-bottom:6px">
              <b style="color:${t.type==='penalty'?'#ff7777':t.type==='bonus'?'#7fc97f':'#d4af37'}">${t.name}.</b>
              ${t.description}
            </li>`).join('')}
        </ul>
      </div>
    ` : ''}`;
}

window.wizPickWorld = function (id) {
  const w = refs.worlds.find(x => x.id === id);
  if (!w) return;
  state.homeWorld = w;
  // World change may invalidate profession
  if (state.profession && !w.allowedProfessions.includes(state.profession.name)) {
    state.profession = null;
    state.purchases = { skills: [], talents: [] };
  }
  render();
};

window.wizRollWorld = function () {
  const r = d100();
  const w = findWorldByRoll(r);
  toast(`d100 → ${r}: ${w ? w.name : '???'}`);
  if (w) window.wizPickWorld(w.id);
};

/* ==========================================================================
   Step 2 — Характеристики
   ========================================================================== */

function renderStep2() {
  const mods = state.homeWorld?.characteristicMods || {};
  const anyMod = Object.keys(mods).length > 0;
  return `
    <div class="block__title">Стадия Вторая: Характеристики</div>
    <p class="wiz-help">Каждая характеристика — 2d10+20. Можно перебить значение вручную. ${anyMod ? 'Бонусы родного мира прибавятся в самом конце — здесь видишь чистый бросок и итог.' : ''}</p>

    <div class="wiz-actions">
      <button class="btn btn--small" onclick="wizRollAllStats()">🎲 Бросить все 2d10+20</button>
    </div>

    <div class="wiz-stats">
      ${STAT_KEYS.map(k => {
        const mod = mods[k] || 0;
        const final = (+state.characteristics[k] || 0) + mod;
        return `
        <div class="wiz-stat">
          <label>${STAT_LABELS[k]} <span style="opacity:.5">(${k})</span></label>
          <div class="wiz-stat__row">
            <input type="number" min="1" max="100" value="${state.characteristics[k]}" onchange="wizSetStat('${k}', this.value)">
            <button class="btn btn--small" onclick="wizRollStat('${k}')">🎲</button>
          </div>
          ${mod ? `<div class="wiz-stat__mod">бросок ${state.characteristics[k]} ${mod>=0?'+':''}${mod} <b style="color:#d4af37">= ${final}</b></div>` : ''}
        </div>`;
      }).join('')}
    </div>`;
}

window.wizSetStat = function (k, v) {
  state.characteristics[k] = Math.max(1, Math.min(100, parseInt(v, 10) || 0));
  render();
};

window.wizRollStat = function (k) {
  state.characteristics[k] = roll2d10plus20();
  render();
};

window.wizRollAllStats = function () {
  STAT_KEYS.forEach(k => { state.characteristics[k] = roll2d10plus20(); });
  render();
};

/* ==========================================================================
   Step 3 — Профессия
   ========================================================================== */

function renderStep3() {
  const allowed = new Set(state.homeWorld?.allowedProfessions || []);
  const list = refs.classes.filter(c => allowed.has(c.name));
  const sel = state.profession;

  return `
    <div class="block__title">Стадия Третья: Профессия</div>
    <p class="wiz-help">Отфильтровано по родному миру: <b>${state.homeWorld.name}</b>. Доступно ${list.length} из 9 профессий.</p>

    <div class="wiz-grid">
      ${list.map(c => `
        <div class="wiz-tile ${sel && sel.name === c.name ? 'wiz-tile--active' : ''}" onclick="wizPickProfession('${escAttr(c.name)}')">
          <div class="wiz-tile__name">${c.name}</div>
          <div class="wiz-tile__sub">${(c.tiers || []).length} тиров</div>
        </div>
      `).join('')}
    </div>

    ${sel ? `
      <div class="wiz-detail">
        <h3>${sel.name}</h3>
        <p style="color:#aaa;margin:8px 0 14px">${sel.description || ''}</p>
        ${sel.tiers?.[0] ? `
          <div class="wiz-row"><b>Стартовый тир:</b> ${sel.tiers[0].name} (${sel.tiers[0].xpRange})</div>
          <p style="color:#999;margin-top:6px;font-size:20px">${sel.tiers[0].description || ''}</p>
        ` : ''}
      </div>
    ` : ''}`;
}

window.wizPickProfession = function (name) {
  const cls = refs.classes.find(c => c.name === name);
  if (!cls) return;
  state.profession = cls;
  state.purchases = { skills: [], talents: [] };
  // Auto-fill starting equipment from reference if exists
  const eq = refs.equipment.find(e => e.name === name);
  // Don't auto-fill — rulebook strings ("Молот или меч") are shown as hint above the picker.
  state.equipment = { weapons: [], armor: [], gear: [], thrones: 0 };
  render();
};

/* ==========================================================================
   Step 4 — Умения и Таланты (трата стартового XP)
   ========================================================================== */

function renderStep4Skills() {
  return `
    <div class="block__title">Стадия Четвёртая: Умения и Таланты</div>
    <p class="wiz-help">Потрать 400 стартового опыта на умения и таланты тира 1 выбранной профессии.</p>
    ${renderXPInner()}`;
}

function renderStep5Gear() {
  return renderStep5GearNew();
}

function renderXPInner() {
  const tiers = accessibleTiers();
  if (!tiers.length) return '<p>Нет данных о доступных тирах.</p>';

  const talentClass = refs.classTalents.find(c => c.name === state.profession.name);

  const tierBlock = (tier, idx) => {
    const talentTier = talentClass?.tiers?.[idx];
    const skillRows = (tier.skills || []).map(s => {
      const owned = state.purchases.skills.some(p => p.name === s.name);
      return `
        <tr style="cursor:pointer" onclick="wizToggleSkill('${escAttr(s.name)}', ${s.cost})">
          <td style="width:40px"><input type="checkbox" ${owned?'checked':''} onclick="event.stopPropagation();wizToggleSkill('${escAttr(s.name)}', ${s.cost})"></td>
          <td>${s.name}</td>
          <td style="color:#d4af37;text-align:center;width:80px">${s.cost}</td>
          <td style="color:#888;font-size:18px">${s.requirements || '—'}</td>
        </tr>`;
    }).join('');
    const talentRows = (talentTier?.talents || []).map(t => {
      const owned = state.purchases.talents.some(p => p.name === t.name);
      return `
        <tr style="cursor:pointer" onclick="wizToggleTalent('${escAttr(t.name)}', ${t.cost})">
          <td style="width:40px"><input type="checkbox" ${owned?'checked':''} onclick="event.stopPropagation();wizToggleTalent('${escAttr(t.name)}', ${t.cost})"></td>
          <td>${t.name}</td>
          <td style="color:#d4af37;text-align:center;width:80px">${t.cost}</td>
          <td style="color:#888;font-size:18px">${t.requirements || '—'}</td>
        </tr>`;
    }).join('');
    return `
      <div class="wiz-tier-block">
        <h3 class="wiz-tier-block__head">Тир ${idx + 1}: ${tier.name} <span style="opacity:.5;font-size:18px">(${tier.xpRange})</span></h3>
        ${skillRows ? `
          <h4 style="margin:10px 0 4px;color:#d4af37">Умения</h4>
          <table class="admin-table"><tbody>${skillRows}</tbody></table>` : ''}
        ${talentRows ? `
          <h4 style="margin:14px 0 4px;color:#d4af37">Таланты</h4>
          <table class="admin-table"><tbody>${talentRows}</tbody></table>` : ''}
      </div>`;
  };

  const rem = remainingXP();
  return `
    <div class="wiz-xp-bar ${rem<0?'wiz-xp-bar--over':''}">
      <span>Доступно: <b>${state.availableXP}</b></span>
      <span>Потрачено: <b>${totalSpentXP()}</b></span>
      <span>Осталось: <b style="color:${rem<0?'#ff5555':rem===0?'#7fc97f':'#d4af37'}">${rem}</b></span>
      <span style="margin-left:auto;opacity:.7">Всего опыта: ${state.totalXP} · Ранг: ${currentTierName()}</span>
    </div>

    ${tiers.map((t, i) => tierBlock(t, i)).join('')}`;
}

window.wizToggleSkill = function (name, cost) {
  const arr = state.purchases.skills;
  const idx = arr.findIndex(p => p.name === name);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push({ name, cost });
  render();
};
window.wizToggleTalent = function (name, cost) {
  const arr = state.purchases.talents;
  const idx = arr.findIndex(p => p.name === name);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push({ name, cost });
  render();
};

function itemStatsLine(kind, ref) {
  if (!ref) return '';
  if (kind === 'weapons') {
    const parts = [];
    if (ref.damage)      parts.push(`Урон ${ref.damage}`);
    if (ref.penetration != null) parts.push(`Пен ${ref.penetration}`);
    if (ref.range)       parts.push(ref.range);
    if (ref.clip)        parts.push(`клип ${ref.clip}`);
    if (ref.rof)         parts.push(`ско ${ref.rof}`);
    if (ref.special && ref.special !== '---') parts.push(ref.special);
    return parts.join(' · ');
  }
  if (kind === 'armor') {
    const parts = [];
    if (ref.ap != null)  parts.push(`AP ${ref.ap}`);
    if (ref.locations)   parts.push(ref.locations);
    if (ref.weight)      parts.push(ref.weight);
    return parts.join(' · ');
  }
  // gear
  const parts = [];
  if (ref.price)        parts.push(`${ref.price} тр`);
  if (ref.availability) parts.push(ref.availability);
  if (ref.weight)       parts.push(ref.weight);
  return parts.join(' · ');
}

/* ---------- Step 5: Unified gear picker (tables with checkboxes) ---------- */

let gearUI = {
  tab: 'weapons',        // 'weapons' | 'armor' | 'gear'
  weaponMode: 'ranged',  // 'ranged' | 'melee'
  gearCat: 'tools',      // ammo | clothing | tools | substances | services | cybernetics | implants | servitors
  source: null,
  filter: '',
};

function gearKindFor(tab, gearCat) {
  return tab === 'weapons' ? 'weapons' : tab === 'armor' ? 'armor' : 'gear';
}

function isPicked(kind, name) {
  return (state.equipment[kind] || []).some(p => p.name === name);
}

function renderStep5GearNew() {
  if (!state.gearInitialized) {
    state.gearInitialized = true;
    // run async after current render so DOM exists for potential modal
    setTimeout(() => initStartingGear(), 0);
  }
  return `
    <div class="block__title">Стадия Пятая: Снаряжение</div>
    <p class="wiz-help">Стартовое снаряжение профессии уже отмечено. Можешь добавить ещё из библиотеки или внести своё внизу — оно сохранится в общей библиотеке.</p>

    ${renderGearSummary()}

    <div class="wiz-tabs">
      <a class="wiz-tab ${gearUI.tab==='weapons'?'wiz-tab--active':''}" onclick="wizGearTab('weapons')">Оружие</a>
      <a class="wiz-tab ${gearUI.tab==='armor'?'wiz-tab--active':''}" onclick="wizGearTab('armor')">Броня</a>
      <a class="wiz-tab ${gearUI.tab==='gear'?'wiz-tab--active':''}" onclick="wizGearTab('gear')">Снаряжение</a>
    </div>

    ${renderGearTable()}

    ${renderGearCustom()}

    <div class="form-group" style="margin-top:18px;max-width:300px">
      <label>Стартовые троны</label>
      <input type="number" min="0" value="${state.equipment.thrones}" onchange="state_equipment_thrones(this.value)">
    </div>`;
}

function renderGearSummary() {
  const chip = (kind, label) => {
    const items = state.equipment[kind] || [];
    if (!items.length) return '';
    return `
      <div class="wiz-sum-group">
        <span class="wiz-sum-group__label">${label}:</span>
        ${items.map(it => `<span class="wiz-sum-chip" title="${escAttr(itemStatsLine(kind, it.ref) || '')}">${it.name}</span>`).join('')}
      </div>`;
  };
  const total = state.equipment.weapons.length + state.equipment.armor.length + state.equipment.gear.length;
  return `
    <div class="wiz-summary">
      <div class="wiz-summary__head">Сейчас выбрано (${total})</div>
      ${total === 0 ? '<div style="color:#666;font-size:19px">Ничего не выбрано — отмечай галочками ниже.</div>' : ''}
      ${chip('weapons','Оружие')}
      ${chip('armor','Броня')}
      ${chip('gear','Снаряжение')}
    </div>`;
}

function renderGearTable() {
  const tab = gearUI.tab;
  const fLower = (gearUI.filter || '').toLowerCase().trim();
  const matches = it => !fLower || (it.name || '').toLowerCase().includes(fLower);

  let groups = [], items = [], subChips = '', sourceChips = '';
  const kind = gearKindFor(tab, gearUI.gearCat);

  if (tab === 'weapons') {
    groups = refs.weapons;
    if (!gearUI.source || !groups.find(g => g.name === gearUI.source)) gearUI.source = groups[0]?.name;
    subChips = `
      <a class="wiz-lib-chip ${gearUI.weaponMode==='ranged'?'wiz-lib-chip--active':''}" onclick="wizGearMode('ranged')">Дальнобойное</a>
      <a class="wiz-lib-chip ${gearUI.weaponMode==='melee'?'wiz-lib-chip--active':''}" onclick="wizGearMode('melee')">Ближнее</a>
    `;
    const grp = groups.find(g => g.name === gearUI.source);
    items = (grp?.[gearUI.weaponMode] || []).filter(matches);
  } else if (tab === 'armor') {
    groups = refs.equip.filter(g => (g.armor||[]).length);
    if (!gearUI.source || !groups.find(g => g.name === gearUI.source)) gearUI.source = groups[0]?.name;
    const grp = groups.find(g => g.name === gearUI.source);
    items = (grp?.armor || []).filter(matches);
  } else {
    const cats = ['ammo','clothing','tools','substances','services','cybernetics','implants','servitors'];
    const catLabels = { ammo:'Боеприпасы', clothing:'Одежда', tools:'Инструменты', substances:'Вещества', services:'Услуги', cybernetics:'Кибернетика', implants:'Импланты', servitors:'Сервиторы' };
    subChips = cats.filter(c => refs.equip.some(g => (g[c]||[]).length)).map(c => `
      <a class="wiz-lib-chip ${c===gearUI.gearCat?'wiz-lib-chip--active':''}" onclick="wizGearCat('${c}')">${catLabels[c]}</a>
    `).join('');
    groups = refs.equip.filter(g => (g[gearUI.gearCat]||[]).length);
    if (!gearUI.source || !groups.find(g => g.name === gearUI.source)) gearUI.source = groups[0]?.name;
    const grp = groups.find(g => g.name === gearUI.source);
    items = (grp?.[gearUI.gearCat] || []).filter(matches);
  }

  sourceChips = groups.map(g => `
    <a class="wiz-lib-chip ${g.name === gearUI.source ? 'wiz-lib-chip--active' : ''}" onclick="wizGearSource('${escAttr(g.name)}')">${g.name}</a>
  `).join('');

  const rows = items.map(it => {
    const owned = isPicked(kind, it.name);
    const stats = itemStatsLine(kind, it);
    const enc = encodeURIComponent(JSON.stringify(it));
    return `
      <tr style="cursor:pointer" onclick="wizGearToggle('${kind}','${enc}')">
        <td style="width:40px"><input type="checkbox" ${owned?'checked':''} onclick="event.stopPropagation();wizGearToggle('${kind}','${enc}')"></td>
        <td>
          <div style="color:${owned?'#7fc97f':'#d4af37'};font-weight:600">${it.name}</div>
          ${stats ? `<div style="color:#888;font-size:17px;margin-top:2px">${stats}</div>` : ''}
        </td>
        <td style="text-align:right;color:#888;font-size:18px;white-space:nowrap">
          ${it.price ? `${it.price} тр` : ''}${it.availability ? `<br>${it.availability}` : ''}
        </td>
      </tr>`;
  }).join('');

  return `
    ${subChips ? `<div class="wiz-lib-chips">${subChips}</div>` : ''}
    <div class="wiz-lib-chips">${sourceChips}</div>
    <input class="wiz-lib-filter" style="margin-bottom:8px" placeholder="🔍 поиск по названию..." value="${escAttr(gearUI.filter)}" oninput="wizGearFilter(this.value)">
    <table class="admin-table">
      <tbody>
        ${rows || '<tr><td colspan="3" style="text-align:center;color:#666;padding:14px">Ничего не найдено</td></tr>'}
      </tbody>
    </table>`;
}

function renderGearCustom() {
  const kind = gearKindFor(gearUI.tab, gearUI.gearCat);
  const label = gearUI.tab === 'weapons' ? 'оружие' : gearUI.tab === 'armor' ? 'броню' : 'предмет';
  const customs = (state.equipment[kind] || []).filter(it => it.custom);
  return `
    <div class="wiz-custom-block">
      <h4>Своё (${label})</h4>
      ${customs.length ? `
        <table class="admin-table">
          <tbody>
            ${customs.map(it => {
              const enc = encodeURIComponent(JSON.stringify({ name: it.name, custom: true }));
              return `
                <tr style="cursor:pointer" onclick="wizGearToggle('${kind}','${enc}')">
                  <td style="width:40px"><input type="checkbox" checked onclick="event.stopPropagation();wizGearToggle('${kind}','${enc}')"></td>
                  <td style="color:#d4af37">${it.name}</td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>` : ''}
      <div style="display:flex;gap:6px;margin-top:8px">
        <input id="customInput" placeholder="Например: Молот или меч" style="flex:1;background:#0a0606;color:#d4af37;border:1px solid #4a3520;border-radius:4px;padding:8px;font-size:19px"
               onkeydown="if(event.key==='Enter'){wizGearAddCustom('${kind}',this.value);this.value='';}">
        <button class="btn btn--small" onclick="(function(){var i=document.getElementById('customInput');wizGearAddCustom('${kind}',i.value);i.value='';})()">+ Добавить</button>
      </div>
    </div>`;
}

window.wizGearTab     = function (t) { gearUI.tab = t; gearUI.source = null; render(); };
window.wizGearMode    = function (m) { gearUI.weaponMode = m; render(); };
window.wizGearCat     = function (c) { gearUI.gearCat = c; gearUI.source = null; render(); };
window.wizGearSource  = function (s) { gearUI.source = s; render(); };
window.wizGearFilter  = function (v) {
  gearUI.filter = v;
  // re-render but keep focus on filter input
  render();
  const inp = document.querySelector('input.wiz-lib-filter');
  if (inp) { inp.focus(); inp.setSelectionRange(v.length, v.length); }
};

window.wizGearToggle = function (kind, encoded) {
  const item = JSON.parse(decodeURIComponent(encoded));
  const arr = state.equipment[kind];
  const idx = arr.findIndex(p => p.name === item.name);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push({ name: item.name, ref: item });
  render();
};

window.wizGearAddCustom = async function (kind, name) {
  name = (name || '').trim();
  if (!name) return;
  if (state.equipment[kind].some(p => p.name === name)) return toast('Уже выбрано');
  const hint = kind === 'weapons' ? { subKind: gearUI.weaponMode }
              : kind === 'gear'   ? { category: gearUI.gearCat }
              : {};
  const ref = { name };
  await addCustomToLibrary(kind, ref, hint);
  state.equipment[kind].push({ name, ref });
  gearUI.source = 'Свои';
  toast(`Добавлено в библиотеку: ${name}`);
  render();
};

window.state_equipment_thrones = function (v) { state.equipment.thrones = parseInt(v,10) || 0; };

/* ==========================================================================
   Step 5 — Биография
   ========================================================================== */

function renderStep6Bio() {
  const b = state.bio;
  return `
    <div class="block__title">Стадия Шестая: Оживляем Персонажа</div>
    <p class="wiz-help">Имя обязательно — остальные поля по желанию. Очки Судьбы по умолчанию 3 (см. рулбук, варьируется от 1 до 4).</p>

    <div class="form-group"><label>Имя персонажа *</label>
      <input value="${escAttr(b.name)}" oninput="wizSetBio('name', this.value)"></div>

    <div class="form-group"><label>Портрет (путь)</label>
      <input value="${escAttr(b.portrait)}" oninput="wizSetBio('portrait', this.value)" placeholder="/assets/... или /uploads/...">
      <input type="file" accept="image/*" onchange="wizUploadPortrait(this)" style="margin-top:4px"></div>

    <div class="wiz-bio-grid">
      <div class="form-group"><label>Пол</label><input value="${escAttr(b.gender)}" oninput="wizSetBio('gender', this.value)"></div>
      <div class="form-group"><label>Возраст</label><input value="${escAttr(b.age)}" oninput="wizSetBio('age', this.value)"></div>
      <div class="form-group"><label>Телосложение</label><input value="${escAttr(b.build)}" oninput="wizSetBio('build', this.value)"></div>
      <div class="form-group"><label>Кожа</label><input value="${escAttr(b.skinColor)}" oninput="wizSetBio('skinColor', this.value)"></div>
      <div class="form-group"><label>Волосы</label><input value="${escAttr(b.hairColor)}" oninput="wizSetBio('hairColor', this.value)"></div>
      <div class="form-group"><label>Глаза</label><input value="${escAttr(b.eyeColor)}" oninput="wizSetBio('eyeColor', this.value)"></div>
      <div class="form-group"><label>Очки Судьбы</label><input type="number" min="0" max="5" value="${b.fate}" onchange="wizSetBio('fate', parseInt(this.value,10)||0)"></div>
    </div>

    <div class="wiz-divination">
      <h4>Имперское Пророчество (Таблица 1-18)</h4>
      <p class="wiz-help">Брось d100, чтобы получить пророчество — цитату и мехэффект (Безумие, Порча, Раны, Судьба, бонус к характеристике и т.п.). Эффект применяется вручную при необходимости.</p>
      <div class="wiz-actions">
        <button class="btn btn--small" onclick="wizRollDivination()">🎲 Бросить d100</button>
      </div>
      ${b.divinationQuote ? `
        <div class="wiz-detail" style="margin-top:10px">
          <div style="color:#888">Бросок: ${b.divinationRoll}</div>
          <div style="color:#d4af37;font-style:italic;margin:6px 0">«${b.divinationQuote}»</div>
          <div style="color:#bbb"><b>Эффект:</b> ${b.divinationEffect}</div>
        </div>` : ''}
    </div>

    <div class="form-group" style="margin-top:14px">
      <label>Заметки / биография</label>
      <textarea rows="4" oninput="wizSetBio('notes', this.value)">${escAttr(b.notes)}</textarea>
    </div>`;
}

window.wizSetBio = function (key, v) {
  state.bio[key] = v;
  // For 'name', avoid re-render (would kill focus); just toggle Finish button state in place.
  if (key === 'name') {
    const btn = document.querySelector('button[onclick="wizFinish()"]');
    if (btn) {
      btn.disabled = !v;
      btn.style.opacity = v ? '1' : '.4';
      btn.style.cursor = v ? 'pointer' : 'not-allowed';
    }
  }
};

window.wizUploadPortrait = async function (input) {
  const file = input.files?.[0];
  if (!file) return;
  try {
    const res = await api.uploadImage(file);
    state.bio.portrait = res.path;
    render();
  } catch (e) { toast('Ошибка загрузки: ' + e.message); }
};

window.wizRollDivination = function () {
  const r = d100();
  const entry = findDivinationByRoll(r);
  state.bio.divinationRoll   = r;
  state.bio.divinationQuote  = entry?.quote  || '';
  state.bio.divinationEffect = entry?.effect || '';
  render();
};

/* ==========================================================================
   Navigation + Finish
   ========================================================================== */

window.wizBack = function () { if (state.step > 1) { state.step--; render(); } };
window.wizNext = function () {
  const total = getStepIds().length;
  if (canAdvance() && state.step < total) { state.step++; render(); }
};

window.wizFinish = async function () {
  if (!state.bio.name) return toast('Имя обязательно');

  // Build skills list from purchases + home world freebies
  const homeWorldSkills = state.homeWorld.skills || [];
  const purchasedSkills = state.purchases.skills.map(p => p.name);
  const skills = [...new Set([...homeWorldSkills, ...purchasedSkills])];

  const talents = state.purchases.talents.map(p => p.name);

  // Build notes block
  const noteLines = [];
  if (state.bio.notes) noteLines.push(state.bio.notes);
  noteLines.push('');
  noteLines.push(`— Родной Мир: ${state.homeWorld.name}`);
  noteLines.push(`— Особенности мира: ${state.homeWorld.traits.map(t => t.name).join(', ')}`);
  if (state.bio.divinationQuote) {
    noteLines.push('');
    noteLines.push(`Пророчество (${state.bio.divinationRoll}): «${state.bio.divinationQuote}»`);
    noteLines.push(`Эффект: ${state.bio.divinationEffect}`);
  }
  const bioParts = [];
  ['gender','age','build','skinColor','hairColor','eyeColor'].forEach(k => {
    if (state.bio[k]) bioParts.push(`${({gender:'Пол',age:'Возраст',build:'Телосложение',skinColor:'Кожа',hairColor:'Волосы',eyeColor:'Глаза'})[k]}: ${state.bio[k]}`);
  });
  if (bioParts.length) { noteLines.push(''); noteLines.push(bioParts.join('; ')); }

  // Build weapons/armor/items in character sheet shape, copying stats from ref when available
  const weapons = state.equipment.weapons.filter(it => it.name).map(it => ({
    name: it.name,
    attack: it.ref?.rof || '',
    damage: it.ref ? [it.ref.damage, it.ref.penetration != null ? `Пен ${it.ref.penetration}` : ''].filter(Boolean).join(' / ') : '',
    notes:  it.ref ? [it.ref.range, it.ref.clip ? `клип ${it.ref.clip}` : '', it.ref.special && it.ref.special !== '---' ? it.ref.special : ''].filter(Boolean).join(', ') : '',
  }));
  const armor = state.equipment.armor.filter(it => it.name).map(it => ({
    name: it.name,
    ap: it.ref?.ap != null ? String(it.ref.ap) : '',
    location: it.ref?.locations || '',
    notes: it.ref?.weight || '',
  }));
  const items = state.equipment.gear.filter(it => it.name).map(it => ({
    name: it.name,
    qty: 1,
    notes: it.ref ? [it.ref.price ? `${it.ref.price} тр` : '', it.ref.availability].filter(Boolean).join(', ') : '',
  }));

  const character = {
    gameId: state.gameId,
    general: {
      name: state.bio.name,
      portrait: state.bio.portrait || '',
      profession: state.profession.name,
      rank: currentTierName(),
      wounds: '10',
      thrones: String(state.equipment.thrones || 0),
      experience: `${totalSpentXP()} / ${state.availableXP} (всего: ${state.totalXP})`,
      insanity: '0',
      corruption: '0',
      fate: String(state.bio.fate),
    },
    characteristics: Object.fromEntries(
      STAT_KEYS.map(k => [k, String(finalStat(k))])
    ),
    skills,
    talents,
    minorPsychic: [...state.minorPsychic],
    psychic: [...state.psychic],
    weapons,
    armor,
    items,
    slots: {},
    notes: noteLines.join('\n'),
  };

  try {
    const created = await api.createCharacter(character);
    toast('Персонаж создан!');
    location.hash = `#/character/${created.id}`;
  } catch (e) {
    toast('Ошибка: ' + e.message);
  }
};

/* ==========================================================================
   Step — Psychic Powers (only for Псайкер)
   ========================================================================== */

let psyUI = { tab: 'minor', discipline: null, filter: '' };

function renderStepPsychic() {
  if (!refs.disciplines.find(d => d.name === psyUI.discipline)) {
    psyUI.discipline = refs.disciplines[0]?.name;
  }
  const isMinor = psyUI.tab === 'minor';
  const fLower = (psyUI.filter || '').toLowerCase().trim();
  const matches = p => !fLower || (p.name || '').toLowerCase().includes(fLower) || (p.description || '').toLowerCase().includes(fLower);

  let items = [];
  if (isMinor) items = (refs.minorPsy || []).filter(matches);
  else {
    const disc = refs.disciplines.find(d => d.name === psyUI.discipline);
    items = (disc?.powers || []).filter(matches);
  }

  const isPicked = name => isMinor
    ? state.minorPsychic.includes(name)
    : state.psychic.includes(name);

  const rows = items.map(it => {
    const owned = isPicked(it.name);
    return `
      <tr style="cursor:pointer" onclick="wizPsyToggle('${escAttr(it.name)}')">
        <td style="width:40px"><input type="checkbox" ${owned?'checked':''} onclick="event.stopPropagation();wizPsyToggle('${escAttr(it.name)}')"></td>
        <td>
          <div style="color:${owned?'#7fc97f':'#d4af37'};font-weight:600">${it.name}</div>
          <div style="color:#888;font-size:17px;margin-top:2px">
            ${it.threshold!=null?`Порог ${it.threshold}`:''}${it.time?` · ${it.time}`:''}${it.range?` · ${it.range}`:''}${it.sustain && it.sustain !== 'Нет'?` · Поддержание: ${it.sustain}`:''}
          </div>
        </td>
      </tr>`;
  }).join('');

  const total = state.minorPsychic.length + state.psychic.length;

  return `
    <div class="block__title">Психосилы</div>
    <p class="wiz-help">Выбери малые психосилы и большие психосилы по дисциплинам. На первом ранге псайкеру обычно доступны несколько малых психосил (число равно половине Бонуса Силы Воли, округление вверх).</p>

    <div class="wiz-summary">
      <div class="wiz-summary__head">Сейчас выбрано (${total})</div>
      ${state.minorPsychic.length ? `
        <div class="wiz-sum-group">
          <span class="wiz-sum-group__label">Малые:</span>
          ${state.minorPsychic.map(n => `<span class="wiz-sum-chip">${n}</span>`).join('')}
        </div>` : ''}
      ${state.psychic.length ? `
        <div class="wiz-sum-group">
          <span class="wiz-sum-group__label">Большие:</span>
          ${state.psychic.map(n => `<span class="wiz-sum-chip">${n}</span>`).join('')}
        </div>` : ''}
      ${total === 0 ? '<div style="color:#666;font-size:19px">Ничего не выбрано — отмечай галочками ниже.</div>' : ''}
    </div>

    <div class="wiz-tabs">
      <a class="wiz-tab ${isMinor?'wiz-tab--active':''}" onclick="wizPsyTab('minor')">Малые психосилы (${refs.minorPsy?.length || 0})</a>
      <a class="wiz-tab ${!isMinor?'wiz-tab--active':''}" onclick="wizPsyTab('discipline')">Дисциплины</a>
    </div>

    ${!isMinor ? `
      <div class="wiz-lib-chips">
        ${refs.disciplines.map(d => `
          <a class="wiz-lib-chip ${d.name === psyUI.discipline ? 'wiz-lib-chip--active' : ''}" onclick="wizPsyDiscipline('${escAttr(d.name)}')">${d.name} (${d.powers?.length || 0})</a>
        `).join('')}
      </div>
      ${psyUI.discipline ? `<p style="color:#888;font-size:18px;margin-bottom:8px">${refs.disciplines.find(d => d.name === psyUI.discipline)?.description || ''}</p>` : ''}
    ` : ''}

    <input class="wiz-lib-filter" style="margin-bottom:8px" placeholder="🔍 поиск по названию или описанию..." value="${escAttr(psyUI.filter)}" oninput="wizPsyFilter(this.value)">
    <table class="admin-table"><tbody>${rows || '<tr><td style="text-align:center;color:#666;padding:14px">Ничего не найдено</td></tr>'}</tbody></table>`;
}

window.wizPsyTab        = function (t) { psyUI.tab = t; render(); };
window.wizPsyDiscipline = function (n) { psyUI.discipline = n; render(); };
window.wizPsyFilter     = function (v) {
  psyUI.filter = v;
  render();
  const inp = document.querySelector('input.wiz-lib-filter');
  if (inp) { inp.focus(); inp.setSelectionRange(v.length, v.length); }
};
window.wizPsyToggle = function (name) {
  const isMinor = psyUI.tab === 'minor';
  const arr = isMinor ? state.minorPsychic : state.psychic;
  const idx = arr.indexOf(name);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(name);
  render();
};

/* ==========================================================================
   Equipment library helpers — merging custom items + auto-resolving rulebook starts
   ========================================================================== */

const GEAR_CATS = ['ammo','clothing','tools','substances','services','cybernetics','implants','servitors'];

function ensureSyntheticGroups() {
  if (!refs.weapons.find(g => g.name === 'Свои')) {
    refs.weapons.push({ name: 'Свои', ranged: [], melee: [], _custom: true });
  }
  if (!refs.equip.find(g => g.name === 'Свои')) {
    const g = { name: 'Свои', armor: [], _custom: true };
    GEAR_CATS.forEach(c => { g[c] = []; });
    refs.equip.push(g);
  }
}

function mergeCustomLibrary(customLib) {
  ensureSyntheticGroups();
  const wGroup = refs.weapons.find(g => g.name === 'Свои');
  const eGroup = refs.equip.find(g => g.name === 'Свои');
  const pushUniq = (arr, items) => (items || []).forEach(i => { if (!arr.some(x => x.name === i.name)) arr.push(i); });
  pushUniq(wGroup.ranged, customLib?.weapons?.ranged);
  pushUniq(wGroup.melee,  customLib?.weapons?.melee);
  pushUniq(eGroup.armor,  customLib?.armor);
  Object.entries(customLib?.gear || {}).forEach(([cat, items]) => {
    if (!eGroup[cat]) eGroup[cat] = [];
    pushUniq(eGroup[cat], items);
  });
}

async function addCustomToLibrary(kind, item, hint = {}) {
  ensureSyntheticGroups();
  const wGroup = refs.weapons.find(g => g.name === 'Свои');
  const eGroup = refs.equip.find(g => g.name === 'Свои');
  let subKind, category;
  if (kind === 'weapons') {
    subKind = hint.subKind === 'ranged' ? 'ranged' : 'melee';
    if (!wGroup[subKind].some(x => x.name === item.name)) wGroup[subKind].push(item);
  } else if (kind === 'armor') {
    if (!eGroup.armor.some(x => x.name === item.name)) eGroup.armor.push(item);
  } else {
    category = hint.category && eGroup[hint.category] ? hint.category : 'tools';
    if (!eGroup[category]) eGroup[category] = [];
    if (!eGroup[category].some(x => x.name === item.name)) eGroup[category].push(item);
  }
  try { await api.addCustomItem({ kind, subKind, category, item }); }
  catch (e) { console.warn('Custom item persist failed:', e); }
}

function findLibraryRef(kind, text) {
  const t = (text || '').toLowerCase().trim();
  if (!t) return null;
  let best = null, bestLen = 0;
  const consider = (it) => {
    const n = (it.name || '').toLowerCase();
    if (n && t.includes(n) && n.length > bestLen) { best = it; bestLen = n.length; }
  };
  if (kind === 'weapons') {
    refs.weapons.forEach(g => { (g.ranged||[]).forEach(consider); (g.melee||[]).forEach(consider); });
  } else if (kind === 'armor') {
    refs.equip.forEach(g => (g.armor||[]).forEach(consider));
  } else {
    refs.equip.forEach(g => GEAR_CATS.forEach(c => (g[c]||[]).forEach(consider)));
  }
  return best;
}

function parseStartingEquipment(eq) {
  const choices = [];
  const autoItems = [];
  ['weapons','armor','gear'].forEach(kind => {
    (eq[kind] || []).forEach(str => {
      const s = str.trim();
      if (/\sили\s/i.test(s)) {
        const opts = s.split(/\s+или\s+/i).map(x => x.trim()).filter(Boolean);
        choices.push({ kind, options: opts, raw: s });
      } else {
        autoItems.push({ kind, text: s });
      }
    });
  });
  return { choices, autoItems };
}

async function resolveAndAdd(kind, text) {
  let ref = findLibraryRef(kind, text);
  if (!ref) {
    ref = { name: text };
    await addCustomToLibrary(kind, ref);
  }
  if (!state.equipment[kind].some(p => p.name === ref.name)) {
    state.equipment[kind].push({ name: ref.name, ref });
  }
}

async function initStartingGear() {
  const eq = refs.equipment.find(e => e.name === state.profession.name);
  if (!eq) { render(); return; }
  const { choices, autoItems } = parseStartingEquipment(eq);
  for (const it of autoItems) await resolveAndAdd(it.kind, it.text);
  if (choices.length) {
    openChoicesModal(choices, async (picks) => {
      for (const p of picks) await resolveAndAdd(p.kind, p.text);
      render();
    });
  } else {
    render();
  }
}

function openChoicesModal(choices, onComplete) {
  const picks = choices.map(() => 0);
  const kindLabel = k => k === 'weapons' ? 'Оружие' : k === 'armor' ? 'Броня' : 'Снаряжение';
  const rerender = () => {
    document.getElementById('modalBody').innerHTML = `
      <h2 style="color:#d4af37;font-size:28px;margin-bottom:10px">Стартовый выбор</h2>
      <p style="color:#999;margin-bottom:14px;font-size:19px">По рулбуку у профессии есть варианты — выбери по одному из каждой пары.</p>
      ${choices.map((c, i) => `
        <div class="wiz-choice">
          <div class="wiz-choice__title">${kindLabel(c.kind)}</div>
          ${c.options.map((opt, j) => `
            <label class="wiz-choice__opt">
              <input type="radio" name="ch_${i}" ${j===picks[i]?'checked':''} onchange="window.__setChoice(${i},${j})">
              <span>${opt}</span>
            </label>
          `).join('')}
        </div>
      `).join('')}
      <div style="text-align:right;margin-top:14px">
        <button class="btn" onclick="window.__confirmChoices()">Подтвердить</button>
      </div>`;
  };
  window.__setChoice = (i, j) => { picks[i] = j; rerender(); };
  window.__confirmChoices = () => {
    const resolved = choices.map((c, i) => ({ kind: c.kind, text: c.options[picks[i]] }));
    closeModal();
    onComplete(resolved);
  };
  showModal('');
  rerender();
}

/* ---------- helpers ---------- */

function escAttr(s) { return String(s ?? '').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, ' '); }
