const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = 3000;

// ---------------------------------------------------------------------------
//  Middleware
// ---------------------------------------------------------------------------

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Legacy image assets (psy/, weapon/, games/*/images, etc.)
app.use('/assets', express.static(__dirname));

// ---------------------------------------------------------------------------
//  Helpers — read / write JSON
// ---------------------------------------------------------------------------

const DATA_DIR = path.join(__dirname, 'data');
const CHARACTERS_DIR = path.join(DATA_DIR, 'characters');

function readJSON(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

ensureDir(DATA_DIR);
ensureDir(CHARACTERS_DIR);
ensureDir(path.join(__dirname, 'uploads'));

// ---------------------------------------------------------------------------
//  File upload (images)
// ---------------------------------------------------------------------------

const storage = multer.diskStorage({
  destination: (req, _file, cb) => cb(null, path.join(__dirname, 'uploads')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, name);
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

app.post('/api/upload', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не загружен' });
  res.json({ path: `/uploads/${req.file.filename}` });
});

// ---------------------------------------------------------------------------
//  API — Games
// ---------------------------------------------------------------------------

app.get('/api/games', (_req, res) => {
  const games = readJSON(path.join(DATA_DIR, 'games.json'));
  res.json(games);
});

app.post('/api/games', (req, res) => {
  const games = readJSON(path.join(DATA_DIR, 'games.json'));
  const game = { id: slug(req.body.name), ...req.body };
  games.push(game);
  writeJSON(path.join(DATA_DIR, 'games.json'), games);
  res.json(game);
});

app.put('/api/games/:id', (req, res) => {
  const games = readJSON(path.join(DATA_DIR, 'games.json'));
  const idx = games.findIndex(g => g.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Игра не найдена' });
  games[idx] = { ...games[idx], ...req.body };
  writeJSON(path.join(DATA_DIR, 'games.json'), games);
  res.json(games[idx]);
});

app.delete('/api/games/:id', (req, res) => {
  let games = readJSON(path.join(DATA_DIR, 'games.json'));
  games = games.filter(g => g.id !== req.params.id);
  writeJSON(path.join(DATA_DIR, 'games.json'), games);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
//  API — Characters
// ---------------------------------------------------------------------------

app.get('/api/characters', (req, res) => {
  const files = fs.readdirSync(CHARACTERS_DIR).filter(f => f.endsWith('.json'));
  const characters = files.map(f => readJSON(path.join(CHARACTERS_DIR, f)));
  if (req.query.gameId) {
    return res.json(characters.filter(c => c.gameId === req.query.gameId));
  }
  res.json(characters);
});

app.get('/api/characters/:id', (req, res) => {
  const filePath = path.join(CHARACTERS_DIR, `${req.params.id}.json`);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Персонаж не найден' });
  res.json(readJSON(filePath));
});

app.post('/api/characters', (req, res) => {
  const char = { id: slug(req.body.general?.name || 'new'), ...req.body };
  writeJSON(path.join(CHARACTERS_DIR, `${char.id}.json`), char);
  res.json(char);
});

app.put('/api/characters/:id', (req, res) => {
  const filePath = path.join(CHARACTERS_DIR, `${req.params.id}.json`);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Персонаж не найден' });
  const existing = readJSON(filePath);
  const updated = deepMerge(existing, req.body);
  writeJSON(filePath, updated);
  res.json(updated);
});

app.delete('/api/characters/:id', (req, res) => {
  const filePath = path.join(CHARACTERS_DIR, `${req.params.id}.json`);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
//  API — Database (skills, talents, psychic, weapons, armor, items)
// ---------------------------------------------------------------------------

const DB_PATH = path.join(DATA_DIR, 'database.json');

app.get('/api/database', (_req, res) => {
  res.json(readJSON(DB_PATH));
});

app.get('/api/database/:category', (req, res) => {
  const db = readJSON(DB_PATH);
  const category = req.params.category;
  if (!db[category]) return res.status(404).json({ error: 'Категория не найдена' });
  res.json(db[category]);
});

// Add entry to a category
app.post('/api/database/:category', (req, res) => {
  const db = readJSON(DB_PATH);
  const category = req.params.category;
  if (!db[category]) db[category] = [];
  const entry = { id: slug(req.body.name), ...req.body };
  db[category].push(entry);
  writeJSON(DB_PATH, db);
  res.json(entry);
});

// Update entry in a category
app.put('/api/database/:category/:entryName', (req, res) => {
  const db = readJSON(DB_PATH);
  const category = req.params.category;
  const entryName = decodeURIComponent(req.params.entryName);
  if (!db[category]) return res.status(404).json({ error: 'Категория не найдена' });

  const idx = db[category].findIndex(e => e.name === entryName);
  if (idx === -1) return res.status(404).json({ error: 'Запись не найдена' });

  db[category][idx] = { ...db[category][idx], ...req.body };
  writeJSON(DB_PATH, db);
  res.json(db[category][idx]);
});

// Delete entry from a category
app.delete('/api/database/:category/:entryName', (req, res) => {
  const db = readJSON(DB_PATH);
  const category = req.params.category;
  const entryName = decodeURIComponent(req.params.entryName);
  if (!db[category]) return res.status(404).json({ error: 'Категория не найдена' });

  db[category] = db[category].filter(e => e.name !== entryName);
  writeJSON(DB_PATH, db);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
//  API — Classes (DM reference: classes → tiers → skills from rulebook)
// ---------------------------------------------------------------------------

app.get('/api/classes', (_req, res) => {
  const parts = ['classes-part1.json', 'classes-part2.json', 'classes-part3.json', 'classes-part4.json', 'classes-part5.json'];
  const classes = parts.flatMap(filename => {
    const fp = path.join(DATA_DIR, filename);
    if (!fs.existsSync(fp)) return [];
    return readJSON(fp).classes || [];
  });
  res.json(classes);
});

// ---------------------------------------------------------------------------
//  API — Skill & Talent descriptions from rulebook
// ---------------------------------------------------------------------------

app.get('/api/descriptions/skills', (_req, res) => {
  const fp = path.join(DATA_DIR, 'skills-descriptions.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : {});
});

app.get('/api/descriptions/talents', (_req, res) => {
  const fp = path.join(DATA_DIR, 'talents-descriptions.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : {});
});

// ---------------------------------------------------------------------------
//  API — Class Talents (DM reference: classes → tiers → talents from rulebook)
// ---------------------------------------------------------------------------

app.get('/api/class-talents', (_req, res) => {
  const files = [
    'talents-adept.json', 'talents-arbiter.json', 'talents-assassin.json',
    'talents-cleric.json', 'talents-guardsman.json', 'talents-psyker.json',
    'talents-scum.json', 'talents-techpriest.json', 'talents-sororitas.json',
  ];
  const classes = files.flatMap(filename => {
    const fp = path.join(DATA_DIR, filename);
    if (!fs.existsSync(fp)) return [];
    const data = readJSON(fp);
    // each file is a single class object { name, tiers }
    return [data];
  });
  res.json(classes);
});

// ---------------------------------------------------------------------------
//  API — Psychic Powers (DM reference)
// ---------------------------------------------------------------------------

app.get('/api/weapons-reference', (_req, res) => {
  const fp = path.join(DATA_DIR, 'weapons-reference.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : []);
});

app.get('/api/equipment-reference', (_req, res) => {
  const fp = path.join(DATA_DIR, 'equipment-reference.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : []);
});

const CUSTOM_ITEMS_PATH = path.join(DATA_DIR, 'custom-items.json');

function readCustomItems() {
  if (!fs.existsSync(CUSTOM_ITEMS_PATH)) {
    return { weapons: { ranged: [], melee: [] }, armor: [], gear: { ammo: [], clothing: [], tools: [], substances: [], services: [], cybernetics: [], implants: [], servitors: [] } };
  }
  return readJSON(CUSTOM_ITEMS_PATH);
}

app.get('/api/custom-items', (_req, res) => {
  res.json(readCustomItems());
});

function pickCustomBucket(lib, kind, subKind, category) {
  if (kind === 'weapons') return lib.weapons[subKind === 'melee' ? 'melee' : 'ranged'];
  if (kind === 'armor')   return lib.armor;
  const cat = category || 'tools';
  if (!lib.gear[cat]) lib.gear[cat] = [];
  return lib.gear[cat];
}

app.post('/api/custom-items/rename', (req, res) => {
  const { kind, subKind, category, oldName, newName } = req.body || {};
  if (!kind || !oldName || !newName) return res.status(400).json({ error: 'kind, oldName, newName обязательны' });
  const lib = readCustomItems();
  const bucket = pickCustomBucket(lib, kind, subKind, category);
  const it = bucket.find(i => i.name === oldName);
  if (!it) return res.status(404).json({ error: 'Не найдено' });
  it.name = newName;
  writeJSON(CUSTOM_ITEMS_PATH, lib);
  res.json({ ok: true, item: it });
});

app.post('/api/custom-items/delete', (req, res) => {
  const { kind, subKind, category, name } = req.body || {};
  if (!kind || !name) return res.status(400).json({ error: 'kind и name обязательны' });
  const lib = readCustomItems();
  const bucket = pickCustomBucket(lib, kind, subKind, category);
  const idx = bucket.findIndex(i => i.name === name);
  if (idx === -1) return res.status(404).json({ error: 'Не найдено' });
  bucket.splice(idx, 1);
  writeJSON(CUSTOM_ITEMS_PATH, lib);
  res.json({ ok: true });
});

app.post('/api/custom-items', (req, res) => {
  const { kind, subKind, category, item } = req.body || {};
  if (!kind || !item || !item.name) return res.status(400).json({ error: 'kind и item.name обязательны' });
  const lib = readCustomItems();
  if (kind === 'weapons') {
    const sk = subKind === 'melee' ? 'melee' : 'ranged';
    if (!lib.weapons[sk].some(i => i.name === item.name)) lib.weapons[sk].push(item);
  } else if (kind === 'armor') {
    if (!lib.armor.some(i => i.name === item.name)) lib.armor.push(item);
  } else {
    const cat = category || 'tools';
    if (!lib.gear[cat]) lib.gear[cat] = [];
    if (!lib.gear[cat].some(i => i.name === item.name)) lib.gear[cat].push(item);
  }
  writeJSON(CUSTOM_ITEMS_PATH, lib);
  res.json({ ok: true, item });
});

app.get('/api/home-worlds', (_req, res) => {
  const fp = path.join(DATA_DIR, 'home-worlds.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : { worlds: [] });
});

app.get('/api/starting-equipment', (_req, res) => {
  const fp = path.join(DATA_DIR, 'starting-equipment.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : { professions: [] });
});

app.get('/api/divination', (_req, res) => {
  const fp = path.join(DATA_DIR, 'divination.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : { entries: [] });
});

app.get('/api/psychic/minor', (_req, res) => {
  const fp = path.join(DATA_DIR, 'minor-psychic-powers.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : { powers: [] });
});

app.get('/api/psychic/disciplines', (_req, res) => {
  const fp = path.join(DATA_DIR, 'psychic-disciplines.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : []);
});

app.get('/api/psychic/images', (_req, res) => {
  const fp = path.join(DATA_DIR, 'psychic-images.json');
  res.json(fs.existsSync(fp) ? readJSON(fp) : {});
});

app.post('/api/psychic/image/:name', (req, res) => {
  const name = decodeURIComponent(req.params.name);
  const { imagePath } = req.body;
  const fp = path.join(DATA_DIR, 'psychic-images.json');
  const images = fs.existsSync(fp) ? readJSON(fp) : {};
  images[name] = imagePath;
  writeJSON(fp, images);
  res.json({ ok: true, path: imagePath });
});

app.delete('/api/psychic/image/:name', (req, res) => {
  const name = decodeURIComponent(req.params.name);
  const fp = path.join(DATA_DIR, 'psychic-images.json');
  const images = fs.existsSync(fp) ? readJSON(fp) : {};
  const oldPath = images[name];
  if (oldPath) {
    // try to delete file
    try {
      const filePath = path.join(__dirname, 'public', oldPath.replace(/^\//, ''));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {}
    // also check uploads folder
    try {
      const uploadsPath = path.join(__dirname, oldPath.replace(/^\//, ''));
      if (fs.existsSync(uploadsPath)) fs.unlinkSync(uploadsPath);
    } catch {}
  }
  delete images[name];
  writeJSON(fp, images);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
//  SPA fallback — all non-API routes serve index.html
// ---------------------------------------------------------------------------

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ---------------------------------------------------------------------------
//  Helpers
// ---------------------------------------------------------------------------

function slug(str) {
  return str
    .toLowerCase()
    .replace(/[а-яё]/g, c => {
      const map = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
      const lat = 'abvgdeejzijklmnoprstufhcchshschyyyeuya'.split('');
      // Simple transliteration
      const ru = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
      const en = ['a','b','v','g','d','e','yo','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','h','ts','ch','sh','sch','','y','','e','yu','ya'];
      const idx = ru.indexOf(c);
      return idx >= 0 ? en[idx] : c;
    })
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (
      source[key] && typeof source[key] === 'object' && !Array.isArray(source[key]) &&
      target[key] && typeof target[key] === 'object' && !Array.isArray(target[key])
    ) {
      result[key] = deepMerge(target[key], source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
//  Start
// ---------------------------------------------------------------------------

app.listen(PORT, () => {
  console.log(`WarChar server running at http://localhost:${PORT}`);
});
