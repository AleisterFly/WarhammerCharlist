/* ==========================================================================
   Home Page — список игровых кампаний + создание кампании
   ========================================================================== */

import { api } from '../api.js';
import { state, invalidateGames } from '../app.js';

export async function renderHome(app) {
  if (!state.games) state.games = await api.getGames();
  const games = state.games;

  app.innerHTML = `
    <div class="container container--narrow">
      <div class="header">
        <h1 class="header__title">☩ Игровые Модули ☩</h1>
        <p class="header__sub">Выберите игровую кампанию</p>
      </div>

      <div class="cards-grid">
        ${games.map(g => `
          <div class="card-wrap">
            <a href="#/game/${g.id}">
              <div class="card">
                <img class="card__img" src="${g.image}" alt="${g.name}" onerror="imgFallback(this)">
                <div class="card__name">${g.name}</div>
                <div class="card__sub">${g.description || ''}</div>
              </div>
            </a>
            <button class="btn btn--small btn--danger card-del" onclick="homeDeleteGame('${g.id}')">×</button>
          </div>
        `).join('')}
      </div>

      <div class="create-row">
        <button class="btn" onclick="homeToggleForm()">+ Создать кампанию</button>
        <a href="#/admin" class="btn btn--ghost">Справочники DM</a>
      </div>

      <div id="homeGameForm" class="block" style="display:none;margin-top:20px">
        <div class="form-group"><label>Название</label><input name="hName"></div>
        <div class="form-group"><label>Описание</label><input name="hDesc"></div>
        <div class="form-group">
          <label>Картинка (путь)</label>
          <input name="hImage" placeholder="/assets/... или /uploads/...">
          <input type="file" accept="image/*" onchange="homeUploadImg(this)" style="margin-top:4px">
        </div>
        <button class="btn" onclick="homeSubmitGame()" style="margin-top:8px">Создать</button>
      </div>
    </div>`;
}

window.homeToggleForm = function () {
  const f = document.getElementById('homeGameForm');
  f.style.display = f.style.display === 'none' ? 'block' : 'none';
};

window.homeUploadImg = async function (input) {
  const file = input.files?.[0];
  if (!file) return;
  try {
    const res = await api.uploadImage(file);
    document.querySelector('[name=hImage]').value = res.path;
  } catch (e) { toast('Ошибка загрузки: ' + e.message); }
};

window.homeSubmitGame = async function () {
  const name = document.querySelector('[name=hName]').value.trim();
  const description = document.querySelector('[name=hDesc]').value.trim();
  const image = document.querySelector('[name=hImage]').value.trim();
  if (!name) return toast('Название обязательно');
  await api.createGame({ name, description, image, characters: [] });
  invalidateGames();
  toast('Кампания создана');
  const app = document.getElementById('app');
  await renderHome(app);
};

window.homeDeleteGame = async function (id) {
  if (!confirm('Удалить кампанию?')) return;
  await api.deleteGame(id);
  invalidateGames();
  toast('Удалено');
  const app = document.getElementById('app');
  await renderHome(app);
};
