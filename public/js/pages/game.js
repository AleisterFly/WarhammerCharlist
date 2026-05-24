/* ==========================================================================
   Game Page — список персонажей кампании + запуск мастера создания
   ========================================================================== */

import { api } from '../api.js';
import { state } from '../app.js';
import { openCharacterWizard } from './character-wizard.js';

export async function renderGame(app, gameId) {
  if (!state.games) state.games = await api.getGames();
  const game = state.games.find(g => g.id === gameId);
  const characters = await api.getCharacters(gameId);

  const gameName = game ? game.name : gameId;

  app.innerHTML = `
    <div class="container container--narrow">
      <div class="header">
        <h1 class="header__title">☩ ${gameName} ☩</h1>
        <p class="header__sub">Выберите персонажа</p>
      </div>

      <div class="nav-bar">
        <a href="#/" class="btn">← Назад к играм</a>
      </div>

      <div class="cards-grid">
        ${characters.map(c => `
          <div class="card-wrap">
            <a href="#/character/${c.id}">
              <div class="card">
                <img class="card__img card__img--portrait"
                     src="${c.general.portrait}"
                     alt="${c.general.name}"
                     onerror="imgFallback(this)">
                <div class="card__name">${c.general.name}</div>
                <div class="card__sub">${c.general.profession}</div>
              </div>
            </a>
            <button class="btn btn--small btn--danger card-del" onclick="gameDeleteChar('${c.id}','${gameId}')">×</button>
          </div>
        `).join('')}
      </div>

      <div class="create-row">
        <button class="btn" onclick="gameStartWizard('${gameId}')">🧙 Создать персонажа</button>
      </div>
    </div>`;
}

window.gameStartWizard = function (gameId) {
  openCharacterWizard(gameId);
};

window.gameDeleteChar = async function (id, gameId) {
  if (!confirm('Удалить персонажа?')) return;
  await api.deleteCharacter(id);
  toast('Удалено');
  const app = document.getElementById('app');
  const { renderGame } = await import('./game.js');
  await renderGame(app, gameId);
};
