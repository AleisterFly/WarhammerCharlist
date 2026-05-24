/* ==========================================================================
   App — роутер + инициализация
   ========================================================================== */

import { api }            from './api.js';
import { renderHome }     from './pages/home.js';
import { renderGame }     from './pages/game.js';
import { renderCharacter } from './pages/character.js';
import { renderAdmin }    from './pages/admin.js';

/* --- State (shared across pages) --- */

export const state = {
  database: null,      // cached database.json
  games: null,         // cached games list
};

export async function loadDatabase() {
  if (!state.database) state.database = await api.getDatabase();
  return state.database;
}

export function invalidateDatabase() { state.database = null; }
export function invalidateGames()    { state.games = null; }

/* --- Router --- */

function getRoute() {
  const hash = location.hash.slice(1) || '/';
  const parts = hash.split('/').filter(Boolean);
  return { path: hash, parts };
}

async function render() {
  const { parts } = getRoute();
  const app = document.getElementById('app');

  try {
    if (parts[0] === 'game' && parts[1]) {
      await renderGame(app, parts[1]);
    } else if (parts[0] === 'character' && parts[1]) {
      await renderCharacter(app, parts[1]);
    } else if (parts[0] === 'admin') {
      await renderAdmin(app, parts[1]);
    } else {
      await renderHome(app);
    }
  } catch (err) {
    console.error(err);
    app.innerHTML = `
      <div class="container container--narrow">
        <div class="block" style="text-align:center;padding:40px">
          <h2 style="color:#ff4444">Ошибка загрузки</h2>
          <p style="color:#999;margin-top:10px">${err.message}</p>
          <a href="#/" class="btn" style="margin-top:20px">На главную</a>
        </div>
      </div>`;
  }
}

window.addEventListener('hashchange', render);
window.addEventListener('load', render);

/* --- Global helpers --- */

window.closeModal = function () {
  document.getElementById('modal').classList.remove('active');
  document.querySelector('.modal-content')?.classList.remove('modal-content--full');
};

window.showModal = function (html) {
  document.getElementById('modalBody').innerHTML = html;
  document.getElementById('modal').classList.add('active');
};

window.toast = function (msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2000);
};

/* Fallback image handler */
window.imgFallback = function (img) {
  img.onerror = null;
  img.src = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect fill="#222" width="80" height="80"/><text x="50%" y="50%" font-size="11" fill="#555" text-anchor="middle" dy=".3em">?</text></svg>'
  );
};
