import { VALLEYS, ALLY_CLASSES, MISSIONS, MAX_PARTY_SIZE, getAllyCost } from './guild-data.js';

// Ícones SVG inline nítidos para cada Vale e Classe (zero 404, escala perfeita).
const VALLEY_SVG = {
  wind: '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 14h16a4 4 0 1 0-4-4"/><path d="M4 20h22a4 4 0 1 1-4 4"/><path d="M9 26h9"/></svg>',
  water: '<svg viewBox="0 0 36 36" fill="currentColor"><path d="M18 4C11 13 7 18.5 7 23a11 11 0 0 0 22 0c0-4.5-4-10-11-19zm-3 21a5 5 0 0 1-3-4.5c0-1 .3-2 .9-3.1-.1 2.8 1 5.1 3.6 6.7-.5.6-1 .9-1.5.9z"/></svg>',
  rock: '<svg viewBox="0 0 36 36" fill="currentColor"><path d="M18 4 30 13l-4 17H10L6 13 18 4zm0 5-7 5.2 2.7 11.8h8.6L25 14.2 18 9z"/></svg>',
  sand: '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="18" cy="18" r="6" fill="currentColor"/><path d="M18 4v4M18 28v4M4 18h4M28 18h4M8 8l3 3M25 25l3 3M28 8l-3 3M11 25l-3 3"/></svg>',
  fire: '<svg viewBox="0 0 36 36" fill="currentColor"><path d="M19 3c1 6 8 9 8 17a9 9 0 1 1-18 0c0-4.2 2.4-7.6 5.2-10.2-.4 3 .8 5 2.5 5.4-1.2-4.6.3-9 2.3-12.2zm-1 17c-1.8 1.5-3 3.3-3 5.2a3 3 0 0 0 6 0c0-2-1.2-3.6-3-5.2z"/></svg>',
  beast: '<svg viewBox="0 0 36 36" fill="currentColor"><circle cx="18" cy="22" r="7"/><ellipse cx="9" cy="14" rx="3" ry="4" transform="rotate(-18 9 14)"/><ellipse cx="14.5" cy="9.5" rx="2.8" ry="3.8" transform="rotate(-6 14.5 9.5)"/><ellipse cx="21.5" cy="9.5" rx="2.8" ry="3.8" transform="rotate(6 21.5 9.5)"/><ellipse cx="27" cy="14" rx="3" ry="4" transform="rotate(18 27 14)"/></svg>'
};

const ALLY_SVG = {
  sword: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 4l3 3-11 11-3-3L21 4z"/><path d="M7 15l6 6"/><path d="M5 23l4-4"/></svg>',
  staff: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 23L18 10"/><path d="M19 4l3 3-3 3-3-3 3-3z" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M14 3l9 4v6c0 6-3.8 10.2-9 12-5.2-1.8-9-6-9-12V7l9-4z"/></svg>',
  bow: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 21c8 0 14-6 14-14"/><path d="M7 21L21 7"/><path d="M16 7h5v5"/></svg>',
  fist: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M8 12V8a2 2 0 1 1 4 0v4m0-5a2 2 0 1 1 4 0v5m0-4a2 2 0 1 1 4 0v7a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-3a2 2 0 0 1 2-2z"/></svg>',
  paw: '<svg viewBox="0 0 28 28" fill="currentColor"><circle cx="14" cy="17.5" r="5"/><circle cx="7.5" cy="11.5" r="2.2"/><circle cx="11.5" cy="7.8" r="2.2"/><circle cx="16.5" cy="7.8" r="2.2"/><circle cx="20.5" cy="11.5" r="2.2"/></svg>'
};

export function createGuildUI(handlers = {}) {
  const $ = (id) => document.getElementById(id);
  const el = {
    valleyOverlay: $('valley-select'),
    valleyGrid: $('valley-grid'),
    valleyBack: $('btn-valley-back'),
    guildModal: $('guild-modal'),
    guildTitle: $('guild-modal-title'),
    guildSubtitle: $('guild-modal-subtitle'),
    guildGold: $('guild-gold-value'),
    guildClose: $('btn-guild-close'),
    tabMissions: $('btn-guild-tab-missions'),
    tabRecruit: $('btn-guild-tab-recruit'),
    missionsPane: $('guild-missions-pane'),
    recruitPane: $('guild-recruit-pane'),
    partyCount: $('guild-party-count'),
    hudGold: $('hud-gold-value'),
    partyHud: $('party-hud')
  };

  let currentTab = 'missions';
  let lastState = null;

  function renderValleys(selectedId) {
    if (!el.valleyGrid) return;
    const nodes = VALLEYS.map((v) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `valley-card${v.id === selectedId ? ' selected' : ''}`;
      btn.style.setProperty('--v-color', v.primary);
      btn.style.setProperty('--v-accent', v.accent);
      btn.innerHTML = `
        <span class="valley-crest" aria-hidden="true">${VALLEY_SVG[v.emblem] || VALLEY_SVG.wind}</span>
        <span class="valley-body">
          <strong>${v.name}</strong>
          <small class="valley-city">${v.city}</small>
          <span class="valley-desc">${v.shortDesc}</span>
          <em class="valley-bonus">${v.bonusLabel}</em>
        </span>
      `;
      btn.addEventListener('click', () => handlers.onValleyPick?.(v.id));
      return btn;
    });
    el.valleyGrid.replaceChildren(...nodes);
  }

  function showValleySelect(selectedId = 'vento') {
    if (!el.valleyOverlay) return;
    renderValleys(selectedId);
    el.valleyOverlay.hidden = false;
    el.valleyOverlay.querySelector('button')?.focus({ preventScroll: true });
  }

  function hideValleySelect() {
    if (el.valleyOverlay) el.valleyOverlay.hidden = true;
  }

  function setTab(tab) {
    currentTab = tab === 'recruit' ? 'recruit' : 'missions';
    if (el.tabMissions) el.tabMissions.setAttribute('aria-selected', String(currentTab === 'missions'));
    if (el.tabRecruit) el.tabRecruit.setAttribute('aria-selected', String(currentTab === 'recruit'));
    if (el.missionsPane) el.missionsPane.hidden = currentTab !== 'missions';
    if (el.recruitPane) el.recruitPane.hidden = currentTab !== 'recruit';
  }

  function renderMissions(state) {
    if (!el.missionsPane) return;
    const active = state.activeMission;
    const goldMult = state.valley?.goldMult ?? 1;
    const cards = MISSIONS.map((m) => {
      const isCurrent = active && active.id === m.id && !active.completed;
      const reward = Math.round(m.reward * goldMult);
      const card = document.createElement('article');
      card.className = `guild-card mission-card${isCurrent ? ' active' : ''}`;
      card.innerHTML = `
        <div class="guild-card-head">
          <div>
            <h3>${m.title}</h3>
            <p class="guild-meta">${m.subtitle} · ${m.difficultyLabel} · ${m.enemies.length} inimigos</p>
          </div>
          <span class="guild-reward">${reward} ouro</span>
        </div>
        <p class="guild-card-desc">${m.desc}</p>
        <div class="guild-card-foot">
          <span class="guild-progress">${isCurrent ? `Em andamento · ${active.killed}/${active.total}` : 'Disponível'}</span>
          <button type="button" class="guild-action-btn${isCurrent ? ' secondary' : ' primary'}">${isCurrent ? 'Ir ao combate' : 'Aceitar'}</button>
        </div>
      `;
      const btn = card.querySelector('button');
      btn.addEventListener('click', () => {
        if (isCurrent) {
          closeGuild();
        } else {
          handlers.onAcceptMission?.(m.id);
        }
      });
      return card;
    });
    el.missionsPane.replaceChildren(...cards);
  }

  function renderRecruit(state) {
    if (!el.recruitPane) return;
    const partyCount = state.party?.length ?? 0;
    const full = partyCount >= MAX_PARTY_SIZE;
    if (el.partyCount) el.partyCount.textContent = `Equipe: ${partyCount}/${MAX_PARTY_SIZE}`;

    const grid = document.createElement('div');
    grid.className = 'recruit-grid';
    const cards = ALLY_CLASSES.map((a) => {
      const cost = getAllyCost(a.id, state.valley);
      const canAfford = state.gold >= cost && !full;
      const owned = (state.party || []).filter((p) => p.classId === a.id).length;
      const card = document.createElement('article');
      card.className = 'guild-card recruit-card';
      card.style.setProperty('--a-color', a.color);
      card.innerHTML = `
        <div class="recruit-top">
          <span class="recruit-icon" aria-hidden="true">${ALLY_SVG[a.icon] || ALLY_SVG.sword}</span>
          <div>
            <h3>${a.name}</h3>
            <p class="guild-meta">${a.role}${owned > 0 ? ` · ${owned} na equipe` : ''}</p>
          </div>
        </div>
        <p class="guild-card-desc">${a.desc}</p>
        <p class="recruit-stats">Vida ${a.hp} · ${a.heal ? `Cura +${a.heal}` : `Dano ${a.dmg}`}</p>
        <div class="guild-card-foot">
          <span class="guild-reward">${cost} ouro</span>
          <button type="button" class="guild-action-btn primary"${canAfford ? '' : ' disabled'}>${full ? 'Equipe cheia' : state.gold < cost ? 'Sem ouro' : 'Contratar'}</button>
        </div>
      `;
      const btn = card.querySelector('button');
      btn.addEventListener('click', () => handlers.onRecruit?.(a.id));
      return card;
    });
    grid.replaceChildren(...cards);
    el.recruitPane.replaceChildren(grid);
  }

  function renderGuild(state) {
    lastState = state;
    if (el.guildTitle) el.guildTitle.textContent = state.valley?.guildName || 'Guilda';
    if (el.guildSubtitle) el.guildSubtitle.textContent = `${state.valley?.name || ''} · ${state.valley?.city || ''}`;
    if (el.guildGold) el.guildGold.textContent = `${state.gold} ouro`;
    if (el.hudGold) el.hudGold.textContent = `${state.gold}`;
    renderMissions(state);
    renderRecruit(state);
  }

  function openGuild(tab = 'missions', state = lastState) {
    if (!el.guildModal) return;
    if (state) renderGuild(state);
    setTab(tab);
    el.guildModal.hidden = false;
    el.guildClose?.focus({ preventScroll: true });
  }

  function closeGuild() {
    if (!el.guildModal || el.guildModal.hidden) return;
    el.guildModal.hidden = true;
    handlers.onGuildClose?.();
  }

  function updateGold(gold) {
    const val = String(Math.max(0, Math.floor(gold)));
    if (el.hudGold && el.hudGold.textContent !== val) el.hudGold.textContent = val;
    if (el.guildGold) el.guildGold.textContent = `${val} ouro`;
  }

  function updatePartyHud(party) {
    if (!el.partyHud) return;
    if (!party || party.length === 0) {
      el.partyHud.hidden = true;
      return;
    }
    el.partyHud.hidden = false;
    const rows = party.map((a) => {
      const pct = a.alive ? Math.max(0, Math.min(100, (a.hp / Math.max(1, a.maxHp)) * 100)) : 0;
      const row = document.createElement('div');
      row.className = `party-member${a.alive ? '' : ' down'}`;
      row.style.setProperty('--a-color', a.color);
      row.innerHTML = `
        <span class="party-icon" aria-hidden="true">${ALLY_SVG[a.icon] || ALLY_SVG.sword}</span>
        <div class="party-info">
          <div class="party-head">
            <strong>${a.name}</strong>
            <span>${a.alive ? `${Math.round(pct)}%` : 'Caído'}</span>
          </div>
          <div class="party-track"><i style="width:${pct.toFixed(1)}%"></i></div>
        </div>
      `;
      return row;
    });
    el.partyHud.replaceChildren(...rows);
  }

  el.valleyBack?.addEventListener('click', () => {
    hideValleySelect();
    handlers.onValleyCancel?.();
  });
  el.guildClose?.addEventListener('click', closeGuild);
  el.tabMissions?.addEventListener('click', () => setTab('missions'));
  el.tabRecruit?.addEventListener('click', () => setTab('recruit'));

  return {
    showValleySelect,
    hideValleySelect,
    openGuild,
    closeGuild,
    renderGuild,
    updateGold,
    updatePartyHud,
    get isGuildOpen() { return Boolean(el.guildModal && !el.guildModal.hidden); },
    get isValleyOpen() { return Boolean(el.valleyOverlay && !el.valleyOverlay.hidden); }
  };
}
