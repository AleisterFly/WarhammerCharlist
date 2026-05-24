/**
 * build-talents.js
 * Extracts talent (Т) entries from rulebook.txt for Подонок, Техножрец, Адепта Сороритас
 * and writes talents-scum.json, talents-techpriest.json, talents-sororitas.json
 */

const fs = require('fs');
const path = require('path');

const lines = fs.readFileSync(
  path.join(__dirname, '../rulebook.txt'), 'utf8'
).split('\n');

// Extract talents from a line range (1-based inclusive)
function extractTalents(startLine, endLine) {
  const talents = [];
  for (let i = startLine - 1; i < endLine; i++) {
    const line = lines[i] || '';
    // Match lines like: "Name [optional more name]  100  Т  ---"
    // The type column is exactly " Т " or " Т\r?" at end
    if (/ Т (?:---|\s*$|[А-ЯЁа-яёA-Za-z0-9(])/.test(line) || / Т\s*$/.test(line)) {
      // Parse: everything before the cost is name, then cost, Т, requirements
      const m = line.match(/^(.+?)\s+(\d+)\s+Т\s*(.*)$/);
      if (m) {
        const name = m[1].trim().replace(/\*$/, '').trim();
        const cost = parseInt(m[2]);
        let req = m[3].trim().replace(/\r$/, '');
        if (!req || req === '') req = '---';
        talents.push({ name, cost, requirements: req });
      }
    }
  }
  return talents;
}

// ─── ПОДОНОК ────────────────────────────────────────────────────────────────
const scum = {
  name: 'Подонок',
  tiers: [
    { name: 'Отребье',    xpRange: '0-499',       talents: extractTalents(8695, 8726) },
    { name: 'Пария',      xpRange: '500-999',     talents: extractTalents(8727, 8773) },
    { name: 'Висельник',  xpRange: '1000-1999',   talents: extractTalents(8774, 8810) },
    { name: 'Ренегат',    xpRange: '2000-2999',   talents: extractTalents(8811, 8848) },
    { name: 'Проходимец', xpRange: '3000-5999',   talents: extractTalents(8849, 8890) },
    { name: 'Бандит',     xpRange: '6000-7999',   talents: extractTalents(8891, 8930) },
    { name: 'Налётчик',   xpRange: '8000-9999',   talents: extractTalents(8931, 8981) },
    { name: 'Главарь',    xpRange: '10000-14999', talents: extractTalents(8982, 9037) },
    { name: 'Фиксер',     xpRange: '6000-7999',   talents: extractTalents(9038, 9081) },
    { name: 'Шулер',      xpRange: '8000-9999',   talents: extractTalents(9082, 9127) },
    { name: 'Шарлатан',   xpRange: '10000-14999', talents: extractTalents(9128, 9172) },
  ]
};

// ─── ТЕХНОЖРЕЦ ──────────────────────────────────────────────────────────────
const techpriest = {
  name: 'Техножрец',
  tiers: [
    { name: 'Технограф',          xpRange: '0-499',       talents: extractTalents(9280, 9343) },
    { name: 'Механик',             xpRange: '500-999',     talents: extractTalents(9344, 9387) },
    { name: 'Электрожрец',         xpRange: '1000-1999',   talents: extractTalents(9388, 9443) },
    { name: 'Инженер-Провидец',    xpRange: '2000-2999',   talents: extractTalents(9444, 9510) },
    { name: 'Техножрец',           xpRange: '3000-5999',   talents: extractTalents(9511, 9579) },
    { name: 'Техномант',           xpRange: '6000-7999',   talents: extractTalents(9580, 9634) },
    { name: 'Технодьякон',         xpRange: '6000-7999',   talents: extractTalents(9739, 9793) },
    { name: 'Киберпровидец',       xpRange: '8000-9999',   talents: extractTalents(9635, 9688) },
    { name: 'Омнипророк',          xpRange: '8000-9999',   talents: extractTalents(9794, 9838) },
    { name: 'Магос',               xpRange: '10000-14999', talents: extractTalents(9689, 9738) },
    { name: 'Странствующий Магос', xpRange: '10000-14999', talents: extractTalents(9839, 9900) },
  ]
};

// ─── АДЕПТА СОРОРИТАС ───────────────────────────────────────────────────────
const sororitas = {
  name: 'Адепта Сороритас',
  tiers: [
    { name: 'Неофитка',   xpRange: '0-499',       talents: extractTalents(10069, 10123) },
    { name: 'Хористка',   xpRange: '500-999',     talents: extractTalents(10124, 10171) },
    { name: 'Констанциа', xpRange: '1000-1999',   talents: extractTalents(10172, 10212) },
    { name: 'Диалогос',   xpRange: '2000-2999',   talents: extractTalents(10213, 10271) },
    { name: 'Фамула',     xpRange: '3000-5999',   talents: extractTalents(10272, 10328) },
    { name: 'Нунциа',     xpRange: '6000-7999',   talents: extractTalents(10329, 10379) },
    { name: 'Госпитальер',xpRange: '2000-2999',   talents: extractTalents(10380, 10418) },
    { name: 'Куриа',      xpRange: '3000-5999',   talents: extractTalents(10418, 10458) },
    { name: 'Альмонесса', xpRange: '6000-7999',   talents: extractTalents(10459, 10514) },
    { name: 'Милитант',   xpRange: '2000-2999',   talents: extractTalents(10515, 10556) },
    { name: 'Элохим',     xpRange: '3000-5999',   talents: extractTalents(10557, 10603) },
    { name: 'Целестиа',   xpRange: '6000-7999',   talents: extractTalents(10604, 10650) },
    { name: 'Супериор',   xpRange: '8000-9999',   talents: extractTalents(10651, 10704) },
    { name: 'Легата',     xpRange: '10000-14999', talents: extractTalents(10705, 10970) },
  ]
};

const DATA = path.join(__dirname, '../data');
fs.writeFileSync(path.join(DATA, 'talents-scum.json'), JSON.stringify(scum, null, 2), 'utf8');
fs.writeFileSync(path.join(DATA, 'talents-techpriest.json'), JSON.stringify(techpriest, null, 2), 'utf8');
fs.writeFileSync(path.join(DATA, 'talents-sororitas.json'), JSON.stringify(sororitas, null, 2), 'utf8');

console.log('Подонок тиров:', scum.tiers.length, '| талантов:', scum.tiers.reduce((a,t)=>a+t.talents.length,0));
console.log('Техножрец тиров:', techpriest.tiers.length, '| талантов:', techpriest.tiers.reduce((a,t)=>a+t.talents.length,0));
console.log('Сороритас тиров:', sororitas.tiers.length, '| талантов:', sororitas.tiers.reduce((a,t)=>a+t.talents.length,0));

// Print per tier breakdown
[scum, techpriest, sororitas].forEach(cls => {
  console.log(`\n${cls.name}:`);
  cls.tiers.forEach(t => console.log(`  ${t.name} (${t.xpRange}): ${t.talents.length}`));
});
