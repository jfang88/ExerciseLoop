// Exercise Loop: single-page app with hash routing and no build step.

import { CATEGORIES, EXERCISE_LIST, EXERCISES, getExercise, lowImpactId, spokenName } from './exercises.js';
import { PRESETS, COOL_DOWN_ID } from './presets.js';
import { createPlan, formatTime, normalizeRoutine, resolveMoves, routineSeconds, roundSeconds, LIMITS, PACES, clampInt } from './timeline.js';
import { WorkoutEngine } from './engine.js';
import * as store from './storage.js';
import { summarize, dailyTotals, dayKey, warmupStatus } from './stats.js';
import { beep, say, sayCount, flushCounts, hush, buzz, unlockAudio, keepAwake } from './coach.js';
import { icon } from './icons.js';
import { attachFigure, hydrateFigures } from './figure.js';
import { VERSION } from './version.js';

const root = document.getElementById('app');
const nav = document.getElementById('tabs');
let cleanup = null;
let armed = false; // set by a Start tap so the player can begin without a second tap
let lastSession = null;
let pendingUpdate = null; // a new version is ready; reload once no workout is on screen

function applyPendingUpdate() {
  if (!pendingUpdate || /^#\/(play|done)/.test(location.hash)) return;
  location.replace(`${location.pathname}?updated=${encodeURIComponent(pendingUpdate)}${location.hash}`);
}

// ---------- helpers ----------

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (sel, el = root) => el.querySelector(sel);

function findRoutine(id) {
  return PRESETS.find((r) => r.id === id) || store.getRoutine(id);
}

function hasHighImpact(routine) {
  return routine.items.some((it) => EXERCISES[it.id]?.impact === 'high');
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function range(values, unit) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return lo === hi ? `${lo}${unit}` : `${lo}–${hi}${unit}`;
}

/** How a routine's moves are measured: seconds, counted reps, or a mix. */
function workInfo(routine) {
  const timed = routine.items.filter((it) => it.reps == null).map((it) => it.work ?? routine.work);
  const reps = routine.items.filter((it) => it.reps != null).map((it) => it.reps);
  if (!reps.length) return { chip: `${range(timed, 's')} on`, tile: range(timed, 's'), label: 'work' };
  if (!timed.length) return { chip: range(reps, ' reps'), tile: range(reps, ''), label: 'reps each' };
  return { chip: 'Reps + timed', tile: 'Mixed', label: 'work' };
}

/** "Floor", "Chair" or "Floor + chair" when a routine leaves standing moves. */
function placeLabel(routine) {
  const places = [...new Set(routine.items.map((it) => EXERCISES[it.id]?.place).filter(Boolean))].sort();
  return places.map((p, i) => (i ? p : p[0].toUpperCase() + p.slice(1))).join(' + ');
}

function placeTag(ex) {
  return ex.place ? ` <span class="tag tag-place">${ex.place}</span>` : '';
}

function timeAgo(minutes) {
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `${plural(hours, 'hour')} ago`;
  return `${plural(Math.round(hours / 24), 'day')} ago`;
}

function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 1800);
}

function modal({ title, body = '', actions }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <h2 id="modal-title">${esc(title)}</h2>
        ${body ? `<p>${esc(body)}</p>` : ''}
        <div class="modal-actions">
          ${actions.map((a, i) => `<button class="btn ${a.kind || ''}" data-i="${i}">${esc(a.label)}</button>`).join('')}
        </div>
      </div>`;
    const close = (value) => {
      wrap.remove();
      document.removeEventListener('keydown', onKey, true);
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close(actions.find((a) => a.cancel)?.value ?? null);
      }
    };
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-i]');
      if (b) close(actions[+b.dataset.i].value);
      else if (e.target === wrap) close(actions.find((a) => a.cancel)?.value ?? null);
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    wrap.querySelector('.btn.primary, .btn')?.focus();
  });
}

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Night owl' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function durationText(routine, settings) {
  const total = routineSeconds(routine, settings);
  if (Number.isFinite(total)) return formatTime(total);
  return `${formatTime(roundSeconds(routine, settings))}/loop`;
}

function routineCard(r, settings) {
  const n = r.items.length;
  const rounds = r.rounds === 0 ? 'Endless' : plural(r.rounds, 'round');
  const rest = r.rest ? `${r.rest}s rest` : 'No rest';
  const quiet = !hasHighImpact(r) || settings.lowImpact;
  const place = placeLabel(r);
  return `
    <a class="card" href="#/r/${esc(r.id)}">
      <div class="card-top">
        <h3>${esc(r.name)}</h3>
        <span class="card-time">${r.rounds === 0 ? icon.loop(16) : ''}${esc(durationText(r, settings))}</span>
      </div>
      ${r.blurb ? `<p>${esc(r.blurb)}</p>` : ''}
      <div class="chips">
        <span class="chip">${plural(n, 'move')}</span>
        <span class="chip">${esc(workInfo(r).chip)}</span>
        <span class="chip">${esc(rest)}</span>
        <span class="chip">${esc(rounds)}</span>
        ${quiet ? '<span class="chip chip-quiet">No jumping</span>' : ''}
        ${place ? `<span class="chip chip-place">${esc(place)}</span>` : ''}
      </div>
    </a>`;
}

function statTile(value, label) {
  return `<div class="stat"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
}

// ---------- views ----------

function homeView() {
  const settings = store.getSettings();
  const history = store.getHistory();
  const s = summarize(history);
  const mine = store.listRoutines();

  // Warm-ups go first when you have not trained for a while, and drop to the
  // end when you are still warm from a recent session.
  const reorder = settings.warmupFirst !== false;
  const status = warmupStatus(history, settings.warmupGapHours ?? 2);
  const warmups = reorder ? [...PRESETS.filter((r) => r.warmup), ...mine.filter((r) => r.warmup)] : [];
  const myList = reorder ? mine.filter((r) => !r.warmup) : mine;
  const presetList = reorder ? PRESETS.filter((r) => !r.warmup) : PRESETS;
  const warmupCards = warmups.map((r) => routineCard(normalizeRoutine(r), settings)).join('');
  const warmupTop = reorder && !status.warm && warmups.length ? `
    <section class="warmup-first">
      <div class="section-head">
        <h2>Start with a warm-up</h2>
        <a class="link-btn" href="#/settings">Change</a>
      </div>
      <p class="muted">${status.last ? `Your last workout was ${esc(timeAgo(status.minutesAgo))}. Loosen up first.` : 'Loosen up before your first workout.'}</p>
      <div class="cards">${warmupCards}</div>
    </section>` : '';
  const warmupBottom = reorder && status.warm && warmups.length ? `
    <section>
      <div class="section-head"><h2>Warm-ups</h2></div>
      <p class="muted">You trained ${esc(timeAgo(status.minutesAgo))}, so you're still warm. Warm-ups are down here for now.</p>
      <div class="cards">${warmupCards}</div>
    </section>` : '';
  root.innerHTML = `
    <header class="page-head">
      <p class="eyebrow">${esc(greeting())}</p>
      <h1>Exercise Loop</h1>
      <p class="lede">Short interval workouts, almost all standing. No mat or equipment needed. Pick a loop and press start.</p>
    </header>
    <section class="stat-row" aria-label="Your progress">
      ${statTile(s.streak, s.streak === 1 ? 'day streak' : 'day streak')}
      ${statTile(s.weekMinutes, 'min this week')}
      ${statTile(s.weekSessions, 'sessions this week')}
    </section>
    ${warmupTop}
    <section>
      <div class="section-head">
        <h2>Your routines</h2>
        <a class="btn small" href="#/new">${icon.plus(16)} New</a>
      </div>
      ${myList.length
        ? `<div class="cards">${myList.map((r) => routineCard(normalizeRoutine(r), settings)).join('')}</div>`
        : `<a class="card card-empty" href="#/new"><h3>Build your own loop</h3><p>Pick standing moves, set work and rest times, choose how many rounds (or loop forever).</p></a>`}
    </section>
    <section>
      <div class="section-head"><h2>Workouts</h2></div>
      <div class="cards">${presetList.map((r) => routineCard(r, settings)).join('')}</div>
    </section>
    ${warmupBottom}`;
}

function detailView(id) {
  const raw = findRoutine(id);
  if (!raw) return location.replace('#/');
  const r = normalizeRoutine(raw);
  const settings = store.getSettings();
  const moves = resolveMoves(r, settings);
  const total = routineSeconds(r, settings);
  const high = hasHighImpact(r);

  root.innerHTML = `
    <a class="back" href="#/">${icon.back(18)} Workouts</a>
    <header class="page-head">
      <h1>${esc(r.name)}</h1>
      ${r.blurb ? `<p class="lede">${esc(r.blurb)}</p>` : ''}
    </header>
    <section class="summary-grid">
      ${statTile(Number.isFinite(total) ? formatTime(total) : '∞', Number.isFinite(total) ? 'total' : 'until you stop')}
      ${statTile(r.items.length, 'moves')}
      ${statTile(workInfo(r).tile, workInfo(r).label)}
      ${statTile(r.rest ? `${r.rest}s` : '0s', 'rest')}
      ${statTile(r.rounds === 0 ? '∞' : r.rounds, r.rounds === 1 ? 'round' : 'rounds')}
    </section>
    ${high ? `
      <label class="toggle-row panel">
        <span><b>Low-impact swaps</b><small>Replace jumping moves with quieter versions</small></span>
        <input type="checkbox" class="switch" data-act="low-impact" ${settings.lowImpact ? 'checked' : ''}>
      </label>` : ''}
    <section class="panel">
      <h2>The loop</h2>
      <ol class="move-list">
        ${moves.map((mv) => `
          <li>
            <span class="thumb" data-cat="${mv.exercise.cat}" data-fig="${esc(mv.exercise.id)}" title="${esc(CATEGORIES[mv.exercise.cat]?.label)}"></span>
            <div class="move-text">
              <b>${esc(mv.exercise.name)}${mv.exercise.sides ? ' <span class="tag">each side</span>' : ''}${placeTag(mv.exercise)}</b>
              <small>${esc(mv.exercise.cue)}</small>
              ${mv.swappedFrom ? `<small class="swap">Swapped in for ${esc(mv.swappedFrom.name)}</small>` : ''}
            </div>
            <span class="move-sec">${mv.reps ? `${mv.reps} reps` : `${mv.work}s`}</span>
          </li>`).join('')}
      </ol>
      <p class="loop-note">
        ${r.rest ? `${r.rest}s rest between moves.` : 'No rest between moves: straight into the next.'}
        ${r.rounds === 1 ? '' : r.roundRest ? ` ${r.roundRest}s break between rounds.` : ' Straight back into the next round.'}
        ${r.rounds === 0 ? ' Loops until you stop.' : r.rounds > 1 ? ` ${r.rounds} rounds.` : ''}
        ${moves.some((mv) => mv.reps) ? ` Reps are counted out loud at a ${esc(r.pace)} pace.` : ''}
        ${placeLabel(r) ? ' Moves marked floor or chair need a clear patch of floor or a sturdy chair.' : ''}
      </p>
    </section>
    <div class="action-bar">
      ${raw.builtIn
        ? `<a class="btn" href="#/edit/${esc(r.id)}">Customize</a>`
        : `<a class="btn" href="#/edit/${esc(r.id)}">Edit</a><button class="btn icon-only danger" data-act="delete" aria-label="Delete routine">${icon.trash(18)}</button>`}
      <button class="btn primary grow" data-act="start">${icon.play(18)} Start</button>
    </div>`;

  hydrateFigures(root);

  const onClick = async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'start') {
      armed = true;
      unlockAudio();
      location.hash = `#/play/${r.id}`;
    } else if (act === 'delete') {
      const ok = await modal({
        title: `Delete “${r.name}”?`,
        body: 'Your workout history is kept.',
        actions: [{ label: 'Cancel', value: false, cancel: true }, { label: 'Delete', value: true, kind: 'danger' }],
      });
      if (ok) {
        store.deleteRoutine(r.id);
        toast('Routine deleted');
        location.replace('#/');
      }
    }
  };
  const onChange = (e) => {
    if (e.target.dataset.act === 'low-impact') {
      store.setSettings({ lowImpact: e.target.checked });
      detailView(id);
    }
  };
  root.onclick = onClick;
  root.onchange = onChange;
}

function editorView(id) {
  const source = id ? findRoutine(id) : null;
  if (id && !source) return location.replace('#/');
  const editingCustom = source && !source.builtIn;
  const draft = source
    ? structuredClone({ ...normalizeRoutine(source), ...(source.builtIn ? { id: undefined, name: `My ${source.name}`, blurb: source.blurb } : {}) })
    : { name: '', blurb: '', work: 30, rest: 10, rounds: 2, roundRest: 20, pace: 'steady', items: [] };
  delete draft.builtIn;
  let lastRounds = draft.rounds || 2;
  let pickerCat = 'all';
  let pickerOpen = !source;

  const stepper = (field, label, hint, step) => `
    <div class="field-row">
      <span class="field-label"><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span>
      <div class="stepper" data-field="${field}">
        <button type="button" data-step="${-step}" aria-label="Decrease ${label}">−</button>
        <input type="number" inputmode="numeric" min="${LIMITS[field][0]}" max="${LIMITS[field][1]}" value="${draft[field]}" aria-label="${label}">
        <button type="button" data-step="${step}" aria-label="Increase ${label}">+</button>
      </div>
    </div>`;

  root.innerHTML = `
    <a class="back" href="${source ? `#/r/${esc(source.id)}` : '#/'}">${icon.back(18)} ${source ? esc(source.name) : 'Workouts'}</a>
    <header class="page-head">
      <h1>${editingCustom ? 'Edit routine' : source ? 'Customize' : 'New routine'}</h1>
      ${source?.builtIn ? '<p class="lede">Changes are saved as your own copy. The original stays as it is.</p>' : ''}
    </header>
    <label class="field">
      <span>Name</span>
      <input id="f-name" type="text" maxlength="60" placeholder="Morning loop" value="${esc(draft.name)}">
    </label>
    <section class="panel">
      <h2>Timing</h2>
      ${stepper('work', 'Work', 'Seconds per move', 5)}
      ${stepper('rest', 'Rest between moves', '0 = straight into the next', 5)}
      <div class="field-row">
        <span class="field-label"><b>Loop forever</b><small>Keep going until you press stop</small></span>
        <input type="checkbox" class="switch" id="f-endless" ${draft.rounds === 0 ? 'checked' : ''}>
      </div>
      <div id="rounds-row">${stepper('rounds', 'Rounds', 'Times through the circuit', 1)}</div>
      ${stepper('roundRest', 'Rest between rounds', '0 = straight back in', 5)}
      <div class="field-row">
        <span class="field-label"><b>Rep pace</b><small>Speed for moves counted in reps</small></span>
        <select id="f-pace">
          ${Object.keys(PACES).map((p) => `<option value="${p}" ${draft.pace === p ? 'selected' : ''}>${p[0].toUpperCase() + p.slice(1)}</option>`).join('')}
        </select>
      </div>
    </section>
    <section class="panel">
      <div class="section-head">
        <h2>Moves <span class="count" id="move-count"></span></h2>
        <button class="btn small" data-act="toggle-picker">${icon.plus(16)} Add moves</button>
      </div>
      <div id="picker" class="picker"></div>
      <ol id="moves" class="edit-list"></ol>
    </section>
    <div class="action-bar">
      <div class="total"><small>Total</small><b id="total">0:00</b></div>
      <button class="btn primary grow" data-act="save">${icon.check(18)} Save</button>
    </div>`;

  const roundsRow = $('#rounds-row');

  const refreshTotal = () => {
    const el = $('#total');
    if (!draft.items.length) el.textContent = '0:00';
    else if (draft.rounds === 0) el.textContent = `∞ · ${formatTime(roundSeconds(draft))}/loop`;
    else el.textContent = formatTime(routineSeconds(draft));
    $('#move-count').textContent = draft.items.length ? `(${draft.items.length})` : '';
  };

  const renderMoves = () => {
    const list = $('#moves');
    if (!draft.items.length) {
      list.innerHTML = '<li class="empty">No moves yet. Tap “Add moves” to build your loop.</li>';
    } else {
      list.innerHTML = draft.items.map((it, i) => {
        const ex = getExercise(it.id);
        return `
          <li data-i="${i}">
            <span class="thumb xs" data-cat="${ex.cat}" data-fig="${esc(ex.id)}"></span>
            <span class="edit-name">${esc(ex.name)}${ex.impact === 'high' ? ' <span class="tag">jumps</span>' : ''}${placeTag(ex)}</span>
            <div class="sec-input">
              ${it.reps != null
                ? `<input type="number" inputmode="numeric" min="${LIMITS.reps[0]}" max="${LIMITS.reps[1]}" value="${it.reps}" aria-label="${esc(ex.name)} reps">`
                : `<input type="number" inputmode="numeric" min="${LIMITS.work[0]}" max="${LIMITS.work[1]}" placeholder="${draft.work}" value="${it.work ?? ''}" aria-label="${esc(ex.name)} seconds">`}
              <button type="button" class="unit" data-act="unit" aria-label="Switch between seconds and reps">${it.reps != null ? 'reps' : 's'}</button>
            </div>
            <div class="row-btns">
              <button type="button" data-act="up" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>${icon.up(16)}</button>
              <button type="button" data-act="down" aria-label="Move down" ${i === draft.items.length - 1 ? 'disabled' : ''}>${icon.down(16)}</button>
              <button type="button" data-act="remove" aria-label="Remove">${icon.close(16)}</button>
            </div>
          </li>`;
      }).join('');
    }
    hydrateFigures(list);
    refreshTotal();
  };

  const renderPicker = () => {
    const el = $('#picker');
    el.hidden = !pickerOpen;
    if (!pickerOpen) return;
    const cats = [['all', 'All'], ...Object.entries(CATEGORIES).map(([k, v]) => [k, v.label])];
    const list = EXERCISE_LIST.filter((e) => pickerCat === 'all' || e.cat === pickerCat);
    el.innerHTML = `
      <div class="filter" role="tablist">
        ${cats.map(([k, label]) => `<button type="button" role="tab" aria-selected="${k === pickerCat}" data-cat="${k}">${label}</button>`).join('')}
      </div>
      <div class="pick-grid">
        ${list.map((e) => `
          <button type="button" class="pick" data-add="${e.id}" title="${esc(e.cue)}">
            <span class="thumb sm" data-cat="${e.cat}" data-fig="${e.id}"></span>
            <span>${esc(e.name)}${e.sides ? ' <span class="tag">sides</span>' : ''}${e.impact === 'high' ? ' <span class="tag">jumps</span>' : ''}${placeTag(e)}</span>
            ${icon.plus(16)}
          </button>`).join('')}
      </div>`;
    hydrateFigures(el);
  };

  const syncRounds = () => {
    roundsRow.hidden = draft.rounds === 0;
  };

  const setField = (field, value) => {
    draft[field] = clampInt(value, LIMITS[field], draft[field]);
    if (field === 'rounds' && draft.rounds === 0) draft.rounds = 1; // the stepper never means endless
    const input = root.querySelector(`.stepper[data-field="${field}"] input`);
    if (input && document.activeElement !== input) input.value = draft[field];
    if (field === 'rounds') lastRounds = draft.rounds;
    if (field === 'work') root.querySelectorAll('.sec-input input[placeholder]').forEach((i) => (i.placeholder = draft.work));
    refreshTotal();
  };

  root.onclick = (e) => {
    const stepBtn = e.target.closest('[data-step]');
    if (stepBtn) {
      const field = stepBtn.closest('.stepper').dataset.field;
      setField(field, draft[field] + Number(stepBtn.dataset.step));
      const input = stepBtn.closest('.stepper').querySelector('input');
      input.value = draft[field];
      return;
    }
    const cat = e.target.closest('[role="tab"][data-cat]');
    if (cat) {
      pickerCat = cat.dataset.cat;
      renderPicker();
      return;
    }
    const add = e.target.closest('[data-add]');
    if (add) {
      draft.items.push({ id: add.dataset.add });
      renderMoves();
      toast(`Added ${getExercise(add.dataset.add).name}`);
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    const li = e.target.closest('li[data-i]');
    const i = li ? Number(li.dataset.i) : -1;
    if (act === 'toggle-picker') {
      pickerOpen = !pickerOpen;
      renderPicker();
    } else if (act === 'up' && i > 0) {
      [draft.items[i - 1], draft.items[i]] = [draft.items[i], draft.items[i - 1]];
      renderMoves();
    } else if (act === 'down' && i < draft.items.length - 1) {
      [draft.items[i + 1], draft.items[i]] = [draft.items[i], draft.items[i + 1]];
      renderMoves();
    } else if (act === 'remove' && i >= 0) {
      draft.items.splice(i, 1);
      renderMoves();
    } else if (act === 'unit' && i >= 0) {
      const it = draft.items[i];
      if (it.reps != null) delete it.reps;
      else {
        it.reps = 10;
        delete it.work;
      }
      renderMoves();
      root.querySelector(`li[data-i="${i}"] .sec-input input`)?.focus();
    } else if (act === 'save') {
      draft.name = $('#f-name').value.trim() || (source ? draft.name : 'My loop');
      if (!draft.items.length) {
        toast('Add at least one move');
        pickerOpen = true;
        renderPicker();
        return;
      }
      const saved = store.saveRoutine(normalizeRoutine(draft));
      toast('Saved');
      location.replace(`#/r/${saved.id}`);
    }
  };

  root.oninput = (e) => {
    const stepper = e.target.closest('.stepper');
    if (stepper && e.target.value !== '') {
      setField(stepper.dataset.field, e.target.value);
      return;
    }
    const li = e.target.closest('li[data-i]');
    if (li && e.target.matches('.sec-input input')) {
      const it = draft.items[Number(li.dataset.i)];
      if (it.reps != null) {
        if (e.target.value !== '') it.reps = clampInt(e.target.value, LIMITS.reps, it.reps);
      } else if (e.target.value === '') delete it.work;
      else it.work = clampInt(e.target.value, LIMITS.work, draft.work);
      refreshTotal();
    }
    if (e.target.id === 'f-name') draft.name = e.target.value;
  };

  root.onchange = (e) => {
    if (e.target.id === 'f-endless') {
      draft.rounds = e.target.checked ? 0 : lastRounds;
      if (!e.target.checked) root.querySelector('.stepper[data-field="rounds"] input').value = draft.rounds;
      syncRounds();
      refreshTotal();
    }
    // Snap clamped values back into number fields when they lose focus.
    const stepper = e.target.closest('.stepper');
    if (stepper) e.target.value = draft[stepper.dataset.field];
    if (e.target.matches('.sec-input input')) {
      const it = draft.items[Number(e.target.closest('li').dataset.i)];
      e.target.value = it.reps ?? it.work ?? '';
    }
    if (e.target.id === 'f-pace') {
      draft.pace = e.target.value;
      refreshTotal();
    }
  };

  syncRounds();
  renderPicker();
  renderMoves();
}

function playerView(id) {
  const raw = findRoutine(id);
  if (!raw) return location.replace('#/');
  const routine = normalizeRoutine(raw);
  const settings = store.getSettings();
  const plan = createPlan(routine, settings);
  const engine = new WorkoutEngine(plan);
  let muted = false;
  let saveOnEnd = true;
  const R = 45;
  const C = 2 * Math.PI * R;
  const showFig = settings.showMoves !== false;

  document.body.classList.add('playing');
  root.innerHTML = `
    <div class="player phase-prep${showFig ? ' with-fig' : ''}" id="player">
      <div class="p-top">
        <button class="icon-btn" data-act="close" aria-label="End workout">${icon.close()}</button>
        <div class="p-progress">
          <div class="p-meta"><span id="p-pos"></span><span id="p-total"></span></div>
          ${plan.endless ? '' : '<div class="bar"><i id="p-bar"></i></div>'}
        </div>
        <button class="icon-btn" data-act="mute" aria-label="Mute coach" aria-pressed="false">${icon.soundOn()}</button>
      </div>
      <div class="p-main">
        <button class="ring" data-act="toggle" aria-label="Pause or resume">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle class="ring-track" cx="50" cy="50" r="${R}"/>
            <circle class="ring-fill" id="p-ring" cx="50" cy="50" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="0"/>
          </svg>
          <span class="ring-fig" id="p-fig"></span>
          <span class="ring-num" id="p-sec">0</span>
          <span class="ring-paused">Paused</span>
        </button>
        <div class="p-text">
          <div class="p-phase" id="p-phase">Get ready</div>
          <h1 class="p-name" id="p-name" aria-live="polite"></h1>
          <p class="p-swap" id="p-swap"></p>
          <p class="p-cue" id="p-cue"></p>
          <p class="p-flash" id="p-flash"></p>
        </div>
      </div>
      <div class="p-next" id="p-next"></div>
      <div class="p-controls">
        <button class="icon-btn" data-act="prev" aria-label="Previous">${icon.prev(28)}</button>
        <button class="play-btn" data-act="toggle" aria-label="Pause" id="p-toggle">${icon.pause(34)}</button>
        <button class="icon-btn" data-act="next" aria-label="Skip">${icon.next(28)}</button>
      </div>
      <div class="start-overlay" id="p-start" hidden>
        <h2>${esc(routine.name)}</h2>
        <p>${plan.endless ? 'Loops until you stop' : formatTime(plan.total) + ' total'} · ${plural(plan.count, 'move')}</p>
        <button class="btn primary big" data-act="begin">${icon.play(20)} Start</button>
        <p class="hint">Turn your sound up and stand your phone where you can see it.</p>
      </div>
    </div>`;

  const ui = {
    player: $('#player'), pos: $('#p-pos'), total: $('#p-total'), bar: $('#p-bar'), phase: $('#p-phase'),
    ring: $('#p-ring'), sec: $('#p-sec'), name: $('#p-name'), swap: $('#p-swap'), cue: $('#p-cue'),
    flash: $('#p-flash'), next: $('#p-next'), toggle: $('#p-toggle'), start: $('#p-start'),
    mute: root.querySelector('[data-act="mute"]'),
  };
  // Stick-figure demo of the current move (or the next one during rests).
  const fig = showFig ? attachFigure($('#p-fig'), plan.segmentAt(0).exercise.id) : null;

  const voice = (t) => !muted && settings.voice && say(t);
  const countAloud = (n) => !muted && settings.voice && sayCount(n);
  let repsDone = 0;
  const showReps = (seg) => {
    ui.sec.innerHTML = `${Math.min(seg.reps, repsDone + 1)}<small>/${seg.reps}</small>`;
  };
  const tone = (k) => !muted && settings.beeps && beep[k]();
  const vibe = (p) => settings.vibrate && buzz(p);

  const setNext = (html) => {
    ui.next.innerHTML = html;
    ui.next.classList.toggle('is-empty', !html);
  };

  const posText = (seg) => {
    const roundPart = plan.rounds === 1 ? '' : `Round ${seg.round}${plan.endless ? '' : `/${plan.rounds}`} · `;
    return `${roundPart}Move ${seg.move}/${plan.count}`;
  };

  engine.on('segment', (seg) => {
    ui.player.className = `player phase-${seg.kind}${showFig ? ' with-fig' : ''}${engine.status === 'paused' ? ' is-paused' : ''}`;
    fig?.set(seg.exercise.id);
    ui.flash.textContent = '';
    ui.swap.textContent = '';
    ui.pos.textContent = posText(seg);
    const ex = seg.exercise;
    if (seg.kind === 'prep') {
      ui.phase.textContent = 'Get ready · First up';
      ui.name.textContent = ex.name;
      ui.cue.textContent = ex.cue;
      setNext('');
      voice(`Get ready. ${spokenName(ex)}.`);
    } else if (seg.kind === 'work') {
      ui.phase.textContent = seg.reps ? `Work · ${seg.reps} reps` : 'Work';
      ui.name.textContent = ex.name;
      ui.cue.textContent = ex.cue;
      if (seg.swappedFrom) ui.swap.textContent = `Low-impact swap for ${seg.swappedFrom.name}`;
      if (ex.sides) ui.flash.textContent = 'Switch sides halfway';
      setNext(seg.upNext ? `<span>Next</span> ${esc(seg.upNext.name)}` : '<span>Last one.</span> Finish strong!');
      tone('go');
      vibe(200);
      // Just the short name ("Arm raises"); reps, cues and what's next are on screen.
      voice(spokenName(ex));
      if (seg.reps) {
        repsDone = 0;
        showReps(seg);
      }
    } else if (seg.kind === 'rest') {
      ui.phase.textContent = 'Rest · Up next';
      ui.name.textContent = ex.name;
      ui.cue.textContent = ex.cue;
      setNext('');
      tone('rest');
      vibe([90, 60, 90]);
      voice(`Rest. ${spokenName(ex)} next.`);
    } else if (seg.kind === 'round-rest') {
      ui.phase.textContent = 'Round break';
      ui.name.textContent = plan.endless ? `Round ${seg.nextRound} next` : `Round ${seg.nextRound} of ${plan.rounds} next`;
      ui.cue.textContent = `Shake it out and breathe. Starting with ${ex.name}.`;
      setNext(`<span>Up next</span> ${esc(ex.name)}`);
      tone('rest');
      vibe([90, 60, 90]);
      voice(`Round ${seg.round} done.`);
    }
  });

  engine.on('second', (sec, seg) => {
    if (seg.reps) return; // counted moves show reps, not seconds
    ui.sec.textContent = sec;
    if (sec <= 3 && sec >= 1 && seg.duration > 3) tone('count');
    // With no rest coming, give a spoken heads-up before switching moves.
    if (seg.kind === 'work' && sec === 5 && seg.duration >= 15 && seg.upNext) {
      const following = plan.segmentAt(engine.index + 1);
      if (following?.kind === 'work') voice(`Next, ${spokenName(seg.upNext)}.`);
    }
  });

  // Counted reps: tick and count out loud as each rep completes, and keep the
  // stick figure moving in time with the count.
  engine.on('tick', (remaining, seg) => {
    flushCounts(); // speak any count that was waiting for the coach to finish
    if (!seg.reps) return;
    const elapsed = seg.duration - remaining;
    const done = Math.min(seg.reps, Math.floor(elapsed / seg.tempo + 1e-6));
    if (done !== repsDone) {
      const before = repsDone;
      repsDone = done;
      showReps(seg);
      if (done > before && done < seg.reps) {
        tone('tick');
        // Normally one rep at a time. After a short stall, count every number
        // missed; after a long one (tab in the background), just the latest.
        const from = done - before <= 3 ? before + 1 : done;
        for (let n = from; n <= done; n++) countAloud(n);
      }
    }
    fig?.syncReps(elapsed, seg.tempo);
  });

  engine.on('halfway', () => {
    ui.flash.textContent = 'Switch sides!';
    ui.flash.classList.remove('pulse');
    void ui.flash.offsetWidth;
    ui.flash.classList.add('pulse');
    voice('Switch sides.');
    vibe([60, 40, 60]);
  });

  const paint = () => {
    const seg = engine.segment;
    if (!seg) return;
    const remaining = engine.remaining();
    ui.ring.style.strokeDashoffset = String(C * (1 - remaining / seg.duration));
    if (plan.endless) {
      ui.total.textContent = `${formatTime(engine.totalElapsed())} elapsed`;
    } else {
      const left = engine.totalRemaining();
      ui.total.textContent = `${formatTime(left)} left`;
      if (ui.bar) ui.bar.style.width = `${(100 * (1 - left / plan.total)).toFixed(2)}%`;
    }
  };

  engine.on('state', (status) => {
    const paused = status === 'paused';
    ui.player.classList.toggle('is-paused', paused);
    ui.toggle.innerHTML = paused ? icon.play(34) : icon.pause(34);
    ui.toggle.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    if (paused) {
      hush();
      fig?.pause();
    } else fig?.play();
  });

  engine.on('end', (summary) => {
    stopLoop();
    keepAwake(false);
    if (!saveOnEnd) return;
    const worthSaving = summary.completed || summary.workSeconds >= 30;
    const entry = worthSaving
      ? store.addHistory({ routineId: routine.id, name: routine.name, lowImpact: !!settings.lowImpact, ...summary })
      : null;
    lastSession = { ...summary, routineId: routine.id, name: routine.name, saved: !!entry };
    if (summary.completed) {
      tone('done');
      vibe([200, 100, 200, 100, 400]);
      voice('Workout complete. Nice work!');
    }
    location.replace('#/done');
  });

  let raf = 0;
  let interval = 0;
  const loop = () => {
    engine.tick();
    paint();
    raf = requestAnimationFrame(loop);
  };
  const startLoop = () => {
    raf = requestAnimationFrame(loop);
    // rAF pauses in background tabs; this keeps cues firing (throttled to ~1s).
    interval = setInterval(() => engine.tick(), 250);
  };
  const stopLoop = () => {
    cancelAnimationFrame(raf);
    clearInterval(interval);
  };

  const begin = () => {
    ui.start.hidden = true;
    unlockAudio();
    keepAwake(true);
    engine.start();
    paint();
    startLoop();
  };

  const askToEnd = async () => {
    if (engine.status === 'idle') return history.length > 1 ? history.back() : location.replace(`#/r/${routine.id}`);
    const wasRunning = engine.isRunning;
    engine.pause();
    const workSoFar = engine.workSeconds + (engine.segment?.kind === 'work' ? engine.elapsed() : 0);
    const choice = await modal({
      title: 'End workout?',
      body: workSoFar >= 30 ? 'What you have done so far will be saved to your history.' : 'Less than 30 seconds of work so far, so nothing will be saved.',
      actions: [
        { label: 'Keep going', value: 'resume', kind: 'primary', cancel: true },
        { label: 'End workout', value: 'end' },
      ],
    });
    if (choice === 'end') engine.stop();
    else if (wasRunning) engine.resume();
  };

  const onKey = (e) => {
    if (e.target.closest?.('input, textarea, select') || document.querySelector('.modal-backdrop')) return;
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      if (!ui.start.hidden) begin();
      else engine.toggle();
    } else if (e.key === 'ArrowRight') engine.next();
    else if (e.key === 'ArrowLeft') engine.prev();
    else if (e.key === 'Escape') askToEnd();
    paint();
  };

  root.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'begin') begin();
    else if (act === 'toggle') engine.toggle();
    else if (act === 'next') engine.next();
    else if (act === 'prev') engine.prev();
    else if (act === 'close') askToEnd();
    else if (act === 'mute') {
      muted = !muted;
      if (muted) hush();
      ui.mute.innerHTML = muted ? icon.soundOff() : icon.soundOn();
      ui.mute.setAttribute('aria-pressed', String(muted));
      toast(muted ? 'Coach muted' : 'Coach on');
    }
    paint();
  };
  document.addEventListener('keydown', onKey);

  // Show the first segment before starting so the screen is not blank.
  const first = plan.segmentAt(0);
  ui.sec.textContent = first.duration;
  ui.name.textContent = first.exercise.name;
  ui.cue.textContent = first.exercise.cue;
  ui.pos.textContent = posText(first);
  ui.phase.textContent = first.kind === 'prep' ? 'Get ready · First up' : 'Work';
  setNext('');
  ui.total.textContent = plan.endless ? '0:00 elapsed' : `${formatTime(plan.total)} left`;

  if (armed) begin();
  else ui.start.hidden = false;
  armed = false;

  return () => {
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('playing');
    // Leaving mid-workout (back button) counts as ending it.
    if (engine.status === 'running' || engine.status === 'paused') {
      saveOnEnd = true;
      engine.stop();
    }
    stopLoop();
    keepAwake(false);
    hush();
  };
}

function doneView() {
  const s = lastSession;
  if (!s) return location.replace('#/');
  const stats = summarize(store.getHistory());
  const coolDown = s.routineId !== COOL_DOWN_ID && s.completed;
  root.innerHTML = `
    <div class="done">
      <div class="done-badge ${s.completed ? '' : 'partial'}">${s.completed ? icon.check(44) : icon.flame(40)}</div>
      <h1>${s.completed ? 'Nice work!' : s.saved ? 'Good effort' : 'Workout ended'}</h1>
      <p class="lede">${esc(s.name)}${s.saved ? '' : ' · not saved (under 30s of work)'}</p>
      <section class="summary-grid">
        ${statTile(formatTime(s.totalSeconds), 'total time')}
        ${statTile(formatTime(s.workSeconds), 'work time')}
        ${statTile(s.moves, 'moves')}
        ${statTile(s.rounds, s.rounds === 1 ? 'round' : 'rounds')}
      </section>
      ${stats.streak > 0 ? `<p class="streak">${icon.flame(18)} ${plural(stats.streak, 'day')} in a row</p>` : ''}
      <div class="done-actions">
        ${coolDown ? `<button class="btn primary" data-go="${COOL_DOWN_ID}">Cool down · 5 min</button>` : ''}
        <button class="btn" data-go="${esc(s.routineId)}">Go again</button>
        <a class="btn ghost" href="#/">Done</a>
      </div>
    </div>`;
  root.onclick = (e) => {
    const go = e.target.closest('[data-go]');
    if (!go) return;
    armed = true;
    unlockAudio();
    location.hash = `#/play/${go.dataset.go}`;
  };
}

function historyView() {
  const hist = store.getHistory();
  const s = summarize(hist);
  const days = dailyTotals(hist, 28);
  const max = Math.max(60, ...days.map((d) => d.seconds));
  const todayKey = dayKey(Date.now());
  const yKey = dayKey(Date.now() - 864e5);
  const groups = [];
  for (const h of hist) {
    const k = dayKey(h.at);
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, at: h.at, items: [] });
    groups[groups.length - 1].items.push(h);
  }
  const dayLabel = (g) =>
    g.k === todayKey ? 'Today' : g.k === yKey ? 'Yesterday' : new Date(g.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

  root.innerHTML = `
    <header class="page-head"><h1>History</h1></header>
    <section class="stat-row">
      ${statTile(s.streak, 'day streak')}
      ${statTile(s.weekMinutes, 'min this week')}
      ${statTile(s.allSessions, 'sessions')}
      ${statTile(s.allMinutes, 'total min')}
    </section>
    <section class="panel">
      <h2>Last 4 weeks</h2>
      <div class="heat" role="img" aria-label="Minutes trained per day over the last 28 days">
        ${days.map((d) => {
          const lvl = d.seconds === 0 ? 0 : Math.min(4, 1 + Math.floor((3 * d.seconds) / max));
          const label = `${new Date(d.ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}: ${Math.round(d.seconds / 60)} min`;
          return `<span class="heat-cell l${lvl}${d.key === todayKey ? ' today' : ''}" title="${esc(label)}"></span>`;
        }).join('')}
      </div>
      <div class="heat-legend"><span>Less</span><i class="heat-cell l0"></i><i class="heat-cell l1"></i><i class="heat-cell l2"></i><i class="heat-cell l3"></i><i class="heat-cell l4"></i><span>More</span></div>
    </section>
    <section>
      ${groups.length ? groups.map((g) => `
        <h3 class="day-head">${esc(dayLabel(g))}</h3>
        <ul class="log">
          ${g.items.map((h) => `
            <li>
              <div><b>${esc(h.name)}</b><small>${new Date(h.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · ${plural(h.moves || 0, 'move')}${h.rounds ? ` · ${plural(h.rounds, 'round')}` : ''}</small></div>
              <span class="log-time">${formatTime(h.totalSeconds)}${h.completed ? '' : '<span class="tag">partial</span>'}</span>
            </li>`).join('')}
        </ul>`).join('') : '<p class="empty">No workouts yet. Your finished sessions will show up here.</p>'}
    </section>`;
}

function settingsView() {
  const st = store.getSettings();
  const toggle = (key, title, hint) => `
    <label class="toggle-row">
      <span><b>${title}</b><small>${hint}</small></span>
      <input type="checkbox" class="switch" data-key="${key}" ${st[key] ? 'checked' : ''}>
    </label>`;
  root.innerHTML = `
    <header class="page-head"><h1>Settings</h1></header>
    <section class="panel">
      <h2>Coaching</h2>
      ${toggle('voice', 'Voice coach', 'Announces each move, rest and side switch')}
      ${toggle('beeps', 'Countdown beeps', '3-2-1 beeps before every change')}
      ${toggle('vibrate', 'Vibration', 'Buzz on each change (Android)')}
      <button class="btn small" data-act="test">${icon.soundOn(16)} Test sound</button>
    </section>
    <section class="panel">
      <h2>Workouts</h2>
      ${toggle('showMoves', 'Move animations', 'Show a stick figure demonstrating each move')}
      ${toggle('warmupFirst', 'Warm-up first', 'Put warm-ups at the top of the list when you have not trained for a while')}
      <div class="field-row" id="warmup-gap" ${st.warmupFirst === false ? 'hidden' : ''}>
        <span class="field-label"><b>Still warm for</b><small>After this long, warm-ups move back to the top</small></span>
        <select data-key="warmupGapHours">
          ${store.SETTING_OPTIONS.warmupGapHours.map((n) => `<option value="${n}" ${(st.warmupGapHours ?? 2) === n ? 'selected' : ''}>${plural(n, 'hour')}</option>`).join('')}
        </select>
      </div>
      ${toggle('lowImpact', 'Low-impact swaps', 'Replace jumping moves with quieter versions everywhere')}
      <div class="field-row">
        <span class="field-label"><b>Get-ready countdown</b><small>Time to get in position before the first move</small></span>
        <select data-key="prep">
          ${store.SETTING_OPTIONS.prep.map((n) => `<option value="${n}" ${st.prep === n ? 'selected' : ''}>${n ? `${n}s` : 'Off'}</option>`).join('')}
        </select>
      </div>
    </section>
    <section class="panel">
      <h2>Your data</h2>
      <p class="muted">Routines and history are stored in this browser only. Export a backup to move them to another device.</p>
      <div class="btn-row">
        <button class="btn small" data-act="export">Export backup</button>
        <label class="btn small">Import backup<input type="file" accept="application/json,.json" data-act="import" hidden></label>
        <button class="btn small danger" data-act="clear">Clear history</button>
        <button class="btn small danger" data-act="reset">Reset everything</button>
      </div>
    </section>
    <p class="fine">Exercise Loop ${VERSION} · Check with a doctor before starting a new exercise programme. Stop if you feel pain, dizziness or shortness of breath.</p>`;

  root.onchange = async (e) => {
    const key = e.target.dataset.key;
    if (key) {
      store.setSettings({ [key]: e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value) });
      if (key === 'warmupFirst') $('#warmup-gap').hidden = !e.target.checked;
      toast('Saved');
    }
    if (e.target.dataset.act === 'import' && e.target.files[0]) {
      try {
        store.importData(await e.target.files[0].text());
        toast('Backup restored');
        settingsView();
      } catch {
        toast('That file is not a valid backup');
      }
    }
  };
  root.onclick = async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'test') {
      unlockAudio();
      beep.count();
      setTimeout(beep.count, 400);
      setTimeout(beep.go, 800);
      setTimeout(() => say('Squats. Switch sides halfway.'), 1300);
      buzz(200);
    } else if (act === 'export') {
      const blob = new Blob([store.exportData()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `exerciseloop-backup-${dayKey(Date.now())}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else if (act === 'clear' || act === 'reset') {
      const ok = await modal({
        title: act === 'clear' ? 'Clear all history?' : 'Reset everything?',
        body: act === 'clear' ? 'Your routines and settings are kept.' : 'Deletes your routines, history and settings on this device.',
        actions: [{ label: 'Cancel', value: false, cancel: true }, { label: act === 'clear' ? 'Clear' : 'Reset', value: true, kind: 'danger' }],
      });
      if (!ok) return;
      if (act === 'clear') store.clearHistory();
      else store.resetAll();
      toast('Done');
      settingsView();
    }
  };
}

// ---------- router ----------

const routes = [
  [/^#\/?$/, homeView],
  [/^#\/r\/([\w-]+)$/, detailView],
  [/^#\/new$/, () => editorView(null)],
  [/^#\/edit\/([\w-]+)$/, editorView],
  [/^#\/play\/([\w-]+)$/, playerView],
  [/^#\/done$/, doneView],
  [/^#\/history$/, historyView],
  [/^#\/settings$/, settingsView],
];

function render() {
  if (cleanup) {
    const c = cleanup;
    cleanup = null;
    c();
  }
  root.onclick = root.oninput = root.onchange = null;
  const hash = location.hash || '#/';
  for (const [re, view] of routes) {
    const m = hash.match(re);
    if (!m) continue;
    const result = view(...m.slice(1));
    cleanup = typeof result === 'function' ? result : null;
    const section = hash.startsWith('#/history') ? 'history' : hash.startsWith('#/settings') ? 'settings' : 'home';
    nav.querySelectorAll('a').forEach((a) => a.toggleAttribute('aria-current', a.dataset.tab === section));
    if (!hash.startsWith('#/play')) window.scrollTo(0, 0);
    applyPendingUpdate(); // e.g. leaving a workout that an update arrived during
    return;
  }
  location.replace('#/');
}

nav.innerHTML = `
  <a href="#/" data-tab="home">${icon.home(22)}<span>Workouts</span></a>
  <a href="#/history" data-tab="history">${icon.history(22)}<span>History</span></a>
  <a href="#/settings" data-tab="settings">${icon.settings(22)}<span>Settings</span></a>`;

window.addEventListener('hashchange', render);
render();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  // The service worker says when a new version is ready (see sw.js). Reload
  // into it right away, or once any workout on screen is finished.
  navigator.serviceWorker.onmessage = (e) => {
    if (e.data?.type !== 'new-version') return;
    e.ports[0]?.postMessage({ ok: true });
    pendingUpdate = e.data.version;
    applyPendingUpdate();
  };
  // Check for a new version on every open.
  navigator.serviceWorker.register('./sw.js').then((reg) => reg.update()).catch(() => {});
}

// Just reloaded into a new version: say so, and tidy the URL.
if (new URLSearchParams(location.search).has('updated')) {
  history.replaceState(null, '', location.pathname + location.hash);
  toast(`Updated to ${VERSION}`);
}

// Exposed for debugging in the console.
globalThis.exerciseloop = { store, PRESETS, EXERCISES, lowImpactId };
