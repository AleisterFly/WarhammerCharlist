/* ==========================================================================
   API Client — все запросы к серверу
   ========================================================================== */

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export const api = {

  /* --- Games --- */

  getGames()            { return request('/api/games'); },
  createGame(data)      { return request('/api/games', { method: 'POST', body: data }); },
  updateGame(id, data)  { return request(`/api/games/${id}`, { method: 'PUT', body: data }); },
  deleteGame(id)        { return request(`/api/games/${id}`, { method: 'DELETE' }); },

  /* --- Characters --- */

  getCharacters(gameId) {
    const q = gameId ? `?gameId=${gameId}` : '';
    return request(`/api/characters${q}`);
  },
  getCharacter(id)           { return request(`/api/characters/${id}`); },
  createCharacter(data)      { return request('/api/characters', { method: 'POST', body: data }); },
  updateCharacter(id, data)  { return request(`/api/characters/${id}`, { method: 'PUT', body: data }); },
  deleteCharacter(id)        { return request(`/api/characters/${id}`, { method: 'DELETE' }); },

  /* --- Database --- */

  getDatabase()                    { return request('/api/database'); },
  getCategory(cat)                 { return request(`/api/database/${cat}`); },
  addToCategory(cat, data)         { return request(`/api/database/${cat}`, { method: 'POST', body: data }); },
  updateInCategory(cat, name, data) {
    return request(`/api/database/${cat}/${encodeURIComponent(name)}`, { method: 'PUT', body: data });
  },
  deleteFromCategory(cat, name) {
    return request(`/api/database/${cat}/${encodeURIComponent(name)}`, { method: 'DELETE' });
  },

  /* --- Classes (DM reference) --- */

  getClasses() { return request('/api/classes'); },
  getClassTalents() { return request('/api/class-talents'); },
  getSkillDescriptions() { return request('/api/descriptions/skills'); },
  getTalentDescriptions() { return request('/api/descriptions/talents'); },

  /* --- Weapons reference (DM reference) --- */

  getWeaponsReference() { return request('/api/weapons-reference'); },

  /* --- Equipment reference (DM reference) --- */

  getEquipmentReference() { return request('/api/equipment-reference'); },

  /* --- Character creation references --- */

  getHomeWorlds()         { return request('/api/home-worlds'); },
  getStartingEquipment()  { return request('/api/starting-equipment'); },
  getDivination()         { return request('/api/divination'); },
  getCustomItems()        { return request('/api/custom-items'); },
  addCustomItem(data)     { return request('/api/custom-items', { method: 'POST', body: data }); },
  renameCustomItem(data)  { return request('/api/custom-items/rename', { method: 'POST', body: data }); },
  deleteCustomItem(data)  { return request('/api/custom-items/delete', { method: 'POST', body: data }); },

  /* --- Psychic Powers (DM reference) --- */

  getMinorPsychic() { return request('/api/psychic/minor'); },
  getPsychicDisciplines() { return request('/api/psychic/disciplines'); },
  getPsychicImages() { return request('/api/psychic/images'); },
  savePsychicImage(name, imagePath) {
    return request(`/api/psychic/image/${encodeURIComponent(name)}`, { method: 'POST', body: { imagePath } });
  },
  deletePsychicImage(name) {
    return request(`/api/psychic/image/${encodeURIComponent(name)}`, { method: 'DELETE' });
  },

  /* --- Upload --- */

  async uploadImage(file) {
    const form = new FormData();
    form.append('image', file);
    const res = await fetch('/api/upload', { method: 'POST', body: form });
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  },
};
