import { emblem, house, scene } from './art.js';
import * as G from './game.js';
import { ROLES } from './game.js';
import { encodeQr, qrToSvg } from './qr.js';
import * as sound from './sound.js';
import { h, roleCard } from './ui.js';

const GAME_KEY = 'werewolf-th:game';
const SETUP_KEY = 'werewolf-th:setup';
const $ = (id) => document.getElementById(id);
const $app = $('app');
const $dialog = $('dialog');

/* ---------- storage ---------- */

const memory = new Map(); // Private windows can refuse localStorage.
function load(key) {
  try { return localStorage.getItem(key); } catch { return memory.get(key) ?? null; }
}
function store(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { memory.set(key, value); }
}

function loadSetup() {
  const fresh = { names: Array(7).fill(''), roles: null, reveal: true, peace: false, voice: true, minutes: 3 };
  try {
    const saved = JSON.parse(load(SETUP_KEY));
    const names = saved.names.filter((n) => typeof n === 'string').slice(0, G.MAX_PLAYERS);
    if (names.length < G.MIN_PLAYERS) return fresh;
    const known = saved.roles && ['wolf', ...G.SPECIALS].every((r) => Number.isInteger(saved.roles[r]) && saved.roles[r] >= 0);
    const roles = known && G.rolesValid(names.length, saved.roles) ? saved.roles : null;
    return {
      names,
      roles, // null follows the recommended set
      reveal: saved.reveal !== false,
      peace: saved.peace === true,
      voice: saved.voice !== false,
      minutes: [0, 2, 3, 5, 8].includes(saved.minutes) ? saved.minutes : 3,
    };
  } catch {
    return fresh;
  }
}

/* ---------- state ---------- */

let setup = loadSetup();
let state = G.parseSaved(load(GAME_KEY)); // null while setting up
let selected = null;
let useHeal = false;
let paused = state?.phase === 'night'; // After a reload, wait for a tap before the night goes on.
let run = 0; // Goes up when the screen changes, so that old waits stop.
let timer = { left: 0, endsAt: null };

const saveSetup = () => store(SETUP_KEY, JSON.stringify(setup));
const roles = () => setup.roles ?? G.recommendedRoles(setup.names.length);
const auto = () => setup.voice && sound.hasVoice();
const nameOf = (i) => state.players[i].name;
const namesOf = (list) => list.map(nameOf).join(' และ ');
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function go(next) {
  state = next;
  selected = null;
  useHeal = false;
  store(GAME_KEY, state && JSON.stringify(state));
  if (state?.phase === 'day') timer = { left: setup.minutes * 60, endsAt: null };
  enter();
}

/** Draws the current screen and, with the voice on, plays its script. */
async function enter() {
  const mine = ++run;
  const live = () => mine === run;
  sound.hush();
  render();
  sound.setWind(auto() && state?.phase === 'night' && !paused);
  if (!auto() || !state || paused) return;

  if (state.phase === 'night') {
    if (state.stage === 'result') return;
    await sound.say(lineId());
    if (!live()) return;
    const role = G.currentRole(state);
    if (state.stage === 'act') {
      if (G.roleAwake(state, role)) return;
      await wait(5000 + Math.random() * 6000);
    } else {
      await wait(state.stage === 'sleep' ? 3000 : 2500);
    }
    if (live()) go(state.stage === 'act' ? G.closeEyes(state) : G.advanceNight(state));
  } else if (state.phase === 'report' && state.report.kind === 'dawn') {
    sound.say(state.report.deaths.length ? 'dawn-death' : 'dawn-none');
  } else if (state.phase === 'over') {
    sound.say(`win-${state.winner}`);
  }
}

/* ---------- words ---------- */

const CALLS = {
  guard: 'บอดี้การ์ด ลืมตา คืนนี้จะคุ้มกันใคร',
  wolf: 'หมาป่า ลืมตา คืนนี้จะล่าใคร',
  witch: 'แม่มด ลืมตา คืนนี้จะใช้ยาไหม',
  seer: 'ผู้หยั่งรู้ ลืมตา คืนนี้อยากส่องใคร',
};

/** The line on screen, for the person reading. The recordings leave out the night's number. */
function script() {
  if (state.stage === 'sleep') return `คืนที่ ${state.night} ทุกคนหลับตา`;
  const role = G.currentRole(state);
  if (state.stage === 'close') return `${ROLES[role].name} หลับตา`;
  if (role === 'wolf' && G.isPeaceNight(state)) return 'หมาป่า ลืมตา มองหาพวกของตัวเอง คืนนี้ยังไม่ล่า';
  return CALLS[role];
}

/** The recording of script(). */
function lineId() {
  if (state.stage === 'sleep') return 'sleep';
  const role = G.currentRole(state);
  if (state.stage === 'close') return `${role}-close`;
  return role === 'wolf' && G.isPeaceNight(state) ? 'wolf-peace' : role;
}

function reportTitle() {
  const { kind, deaths } = state.report;
  if (kind === 'dawn') return deaths.length ? `เมื่อคืน ${namesOf(deaths)} ตาย` : 'เมื่อคืนไม่มีใครตาย';
  if (kind === 'shot') return `นายพรานยิง ${namesOf(deaths)}`;
  return deaths.length ? `${namesOf(deaths)} ถูกโหวตออก` : 'วันนี้ไม่มีใครถูกโหวตออก';
}

const overTitle = () => ({
  village: 'ชาวบ้านชนะ',
  wolf: 'หมาป่าชนะ',
  none: 'เสมอ ไม่เหลือใครในหมู่บ้าน',
})[state.winner];

function aliveLine() {
  const alive = state.players.filter((p) => p.alive);
  return `เหลือ ${alive.length} คน จาก ${state.players.length} คน`;
}

/* ---------- pieces ---------- */

const btn = (label, onclick, { main = false, disabled = false, key = label } = {}) =>
  h('button', { type: 'button', class: main ? 'btn main' : 'btn', onclick, disabled, 'data-key': key }, label);

/**
 * The village: one house per player.
 * view(i) may return { pick, off, badge, note }: pick makes the house a button.
 */
function village(view, label) {
  const tiles = state.players.map((p, i) => {
    const { pick, off, badge, note, on } = view(i);
    const dead = !p.alive;
    const cls = ['tile', dead && 'dead', off && 'off', on && 'on'].filter(Boolean).join(' ');
    const said = [p.name, dead && 'ตายแล้ว', note].filter(Boolean).join(' · ');
    return h(pick ? 'button' : 'div', {
      class: cls,
      type: pick && 'button',
      onclick: pick,
      'aria-pressed': pick && on != null ? String(on) : null,
      'aria-label': pick ? said : null,
      'data-key': `house-${i}`,
    },
    h('span', { class: 'art', html: house(i) + (badge ? emblem(badge, 'badge') : '') }),
    h('span', { class: 'sign' }, p.name),
    note && h('span', { class: 'note' }, note));
  });
  return h('div', { class: 'village', role: 'group', 'aria-label': label }, h('div', { class: 'tiles' }, ...tiles));
}

/** Thai has no spaces between words, so keep each phrase of a title on one line. */
const phrases = (text) => text.split(' ').flatMap((part) => [h('span', { class: 'phrase' }, part), ' ']);

const screen = (title, text, body, actions) => [
  h('div', { class: 'say' }, h('h2', { 'aria-live': 'polite' }, ...phrases(title)), text && h('p', {}, text)),
  body,
  h('div', { class: 'actions' }, ...actions),
];

const choose = (i) => () => { selected = selected === i ? null : i; render(); };

/* ---------- screens ---------- */

function setupScreen() {
  const n = setup.names.length;
  const set = roles();
  const change = (patch) => { Object.assign(setup, patch); saveSetup(); render(); };
  const resize = (names) => change({ names, roles: null });
  const setRole = (role, count) => change({ roles: { ...set, [role]: count } });

  const homes = setup.names.map((name, i) => h('div', { class: 'tile' },
    h('span', { class: 'art', html: house(i) }),
    h('input', {
      class: 'sign', value: name, maxlength: G.MAX_NAME, placeholder: `บ้าน ${i + 1}`, 'aria-label': `ชื่อผู้เล่นคนที่ ${i + 1}`,
      autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'next', 'data-key': `name-${i}`,
      oninput: (e) => { setup.names[i] = e.target.value; saveSetup(); },
      onkeydown: (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        const next = $app.querySelector(`[data-key="name-${i + 1}"]`);
        if (next) next.focus(); else e.target.blur();
      },
    }),
    n > G.MIN_PLAYERS && h('button', {
      type: 'button', class: 'remove', 'aria-label': `เอา ${name || `บ้าน ${i + 1}`} ออก`,
      onclick: () => resize(setup.names.filter((_, k) => k !== i)),
    }, '×')));

  const step = (role, by, label, ok) => h('button', {
    type: 'button', class: 'step', disabled: !ok, 'aria-label': label, 'data-key': `${role}${by}`, onclick: () => setRole(role, set[role] + by),
  }, by > 0 ? '+' : '−');
  const villagers = G.villagerCount(n, set);
  const roleRow = (role, control) => h('li', {}, h('span', { class: 'mini', html: emblem(role) }),
    h('span', { class: 'role-text' }, h('b', {}, ROLES[role].name), h('small', {}, ROLES[role].job)), control);
  const toggle = (key, on, onclick, label) => h('button', {
    type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label, 'data-key': key, onclick,
  });
  const option = (key, title, text) => h('li', {},
    h('span', { class: 'role-text' }, h('b', {}, title), h('small', {}, text)),
    toggle(key, setup[key], () => change({ [key]: !setup[key] }), title));

  return [h('div', { class: 'setup' },
    h('section', { class: 'people' },
      h('div', { class: 'say' }, h('h2', {}, 'ใครอยู่ในหมู่บ้านบ้าง'), h('p', {}, `${n} คน · ใส่ชื่อบนป้ายหน้าบ้าน เล่นได้ ${G.MIN_PLAYERS}–${G.MAX_PLAYERS} คน`)),
      h('div', { class: 'homes' }, ...homes,
        n < G.MAX_PLAYERS && h('button', {
          type: 'button', class: 'tile add', 'data-key': 'add', onclick: () => {
            resize([...setup.names, '']);
            $app.querySelector(`[data-key="name-${n}"]`)?.focus();
          },
        }, h('span', { class: 'plus' }, '+'), h('span', { class: 'sign' }, 'เพิ่มบ้าน')))),
    h('section', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('h2', {}, 'บทบาท'),
        setup.roles && h('button', { type: 'button', class: 'link', onclick: () => change({ roles: null }) }, 'ใช้ชุดแนะนำ')),
      h('ul', {},
        roleRow('wolf', h('span', { class: 'stepper' },
          step('wolf', -1, 'ลดหมาป่า', set.wolf > 1), h('output', {}, set.wolf),
          step('wolf', 1, 'เพิ่มหมาป่า', set.wolf < G.maxWolves(n) && villagers > 0))),
        ...G.SPECIALS.map((role) => roleRow(role, (() => {
          const control = toggle(role, set[role] === 1, () => setRole(role, set[role] ? 0 : 1), ROLES[role].name);
          control.disabled = set[role] === 0 && villagers === 0;
          return control;
        })())),
        roleRow('villager', h('output', {}, villagers))),
      h('h2', {}, 'กติกา'),
      h('ul', {},
        option('reveal', 'เปิดไพ่คนที่ตาย', 'ปิดไว้ถ้าอยากให้เดากันจนจบเกม'),
        option('peace', 'คืนแรกยังไม่มีการล่า', 'หมาป่าแค่ดูว่าใครเป็นพวก'),
        h('li', {}, h('label', { class: 'role-text', for: 'minutes' }, h('b', {}, 'เวลาคุยตอนกลางวัน')),
          h('select', { id: 'minutes', 'data-key': 'minutes', onchange: (e) => change({ minutes: Number(e.target.value) }) },
            ...[[2, '2 นาที'], [3, '3 นาที'], [5, '5 นาที'], [8, '8 นาที'], [0, 'ไม่จับเวลา']].map(([v, t]) =>
              h('option', { value: v, selected: v === setup.minutes }, t)))),
        sound.hasVoice()
          ? option('voice', 'ให้เครื่องพูดนำตอนกลางคืน', setup.voice ? 'เล่นได้ทุกคน ไม่ต้องมีคนคุมเกม' : 'ให้คนหนึ่งไม่เล่น และเป็นคนอ่านบท')
          : h('li', { class: 'warn' }, h('span', { class: 'role-text' }, h('b', {}, 'ต้องมีคนอ่านบทหนึ่งคน'), h('small', {}, 'โหลดเสียงพูดไม่สำเร็จ ลองรีเฟรชหน้านี้ หรือให้คนหนึ่งไม่เล่น และอ่านบทบนจอตอนกลางคืน')))),
      sound.hasVoice() && setup.voice && btn('ลองฟังเสียง', () => { sound.unlock(); sound.say('wolf'); })),
  ), h('div', { class: 'actions' }, btn('แจกไพ่', () => {
    sound.unlock();
    paused = false;
    go(G.newGame(setup.names, set, setup));
  }, { main: true }))];
}

function dealScreen() {
  const left = state.players.filter((p) => !p.seen).length;
  return screen('ดูไพ่ทีละคน', 'แตะบ้านของตัวเอง แล้วดูไพ่โดยไม่ให้ใครเห็น',
    village((i) => ({
      pick: () => cardDialog(i),
      note: state.players[i].seen ? 'ดูแล้ว' : 'ยังไม่ได้ดู',
      off: state.players[i].seen,
    }), 'เลือกบ้านของคุณ'),
    [btn(left ? `รออีก ${left} คน` : 'เริ่มคืนแรก', () => { sound.unlock(); keepAwake(); go(G.startNight(state)); }, { main: true, disabled: left > 0, key: 'start' })]);
}

function nightScreen() {
  const next = () => go(G.advanceNight(state));
  const { stage } = state;
  const role = G.currentRole(state);
  const manual = !auto();
  const blank = village(() => ({}), 'หมู่บ้าน');

  if (paused) {
    return screen('พักอยู่กลางดึก', 'ให้ทุกคนหลับตาก่อน แล้วแตะเล่นต่อ', blank,
      [btn('เล่นต่อ', () => { sound.unlock(); keepAwake(); paused = false; if (state.stage === 'result') go(G.closeEyes(state)); else enter(); }, { main: true })]);
  }
  if (stage === 'sleep' || stage === 'close') {
    return screen(script(), manual ? 'อ่านออกเสียง รอสักครู่ แล้วแตะไปต่อ' : null, blank,
      manual ? [btn('ไปต่อ', next, { main: true })] : []);
  }
  if (stage === 'result') {
    const target = state.acts.seer;
    const wolf = state.players[target].role === 'wolf';
    return screen(wolf ? `${nameOf(target)} เป็นหมาป่า` : `${nameOf(target)} ไม่ใช่หมาป่า`, 'จำไว้ แล้วแตะก่อนหลับตา',
      village((i) => (i === target ? { on: true, badge: wolf ? 'wolf' : null } : { off: true }), 'ผลการส่อง'),
      [btn('จำได้แล้ว', () => go(G.closeEyes(state)), { main: true })]);
  }
  if (!G.roleAwake(state, role)) {
    return screen(script(), manual ? 'ไม่มีใครตื่น อ่านออกเสียง รอสักสิบวินาที แล้วแตะไปต่อ' : null, blank,
      manual ? [btn('ไปต่อ', () => go(G.closeEyes(state)), { main: true })] : []);
  }

  const done = (target, options) => () => go(G.act(state, target, options));
  const picking = (extra = () => ({})) => village((i) => {
    const can = G.canTarget(state, role, i);
    return { pick: can ? choose(i) : null, off: !can, on: can ? selected === i : null, ...extra(i) };
  }, 'เลือกบ้าน');

  if (role === 'wolf') {
    const pack = (i) => (state.players[i].role === 'wolf' && state.players[i].alive ? { badge: 'wolf', off: false } : {});
    if (G.isPeaceNight(state)) {
      return screen(script(), null, village((i) => ({ off: true, ...pack(i) }), 'ฝูงหมาป่า'), [btn('รู้แล้ว', done(null), { main: true })]);
    }
    return screen(script(), 'ชี้ตกลงกันเงียบ ๆ แล้วแตะบ้านของเหยื่อ', picking(pack),
      [btn(selected == null ? 'เลือกเหยื่อก่อน' : `ล่า ${nameOf(selected)}`, done(selected), { main: true, disabled: selected == null, key: 'ok' })]);
  }
  if (role === 'guard') {
    const note = (i) => (i === state.lastGuard && state.players[i].alive ? { note: 'คุ้มกันเมื่อคืน' } : {});
    return screen(script(), 'แตะบ้านที่จะเฝ้า เลือกบ้านตัวเองก็ได้', picking(note),
      [btn(selected == null ? 'ไม่คุ้มกันใคร' : `คุ้มกัน ${nameOf(selected)}`, done(selected), { main: true, key: 'ok' })]);
  }
  if (role === 'seer') {
    return screen(script(), 'แตะบ้านที่อยากรู้', picking(),
      [btn(selected == null ? 'เลือกบ้านก่อน' : `ส่อง ${nameOf(selected)}`, done(selected), { main: true, disabled: selected == null, key: 'ok' })]);
  }

  const victim = G.victimKnownToWitch(state);
  const lines = [
    victim != null ? `คืนนี้ ${nameOf(victim)} ถูกล่า` : state.heal ? null : 'ยาช่วยชีวิตหมดแล้ว',
    state.poison ? 'ถ้าจะใช้ยาพิษ แตะบ้านของคนนั้น' : 'ยาพิษหมดแล้ว',
  ].filter(Boolean);
  const plan = [useHeal && `ช่วย ${nameOf(victim)}`, selected != null && `วางยา ${nameOf(selected)}`].filter(Boolean);
  return screen(script(), lines.join(' · '), picking((i) => (i === victim ? { note: useHeal ? 'รอดแล้ว' : 'ถูกล่า' } : {})), [
    victim != null && h('button', {
      type: 'button', class: 'btn', 'aria-pressed': String(useHeal), 'data-key': 'heal', onclick: () => { useHeal = !useHeal; render(); },
    }, useHeal ? 'เก็บยาช่วยไว้' : `ใช้ยาช่วย ${nameOf(victim)}`),
    btn(plan.length ? plan.join(' และ ') : 'ไม่ใช้ยา', done(selected, { heal: useHeal }), { main: true, key: 'ok' }),
  ]);
}

const deadBadge = (i) => (!state.players[i].alive && state.reveal ? state.players[i].role : null);

function reportScreen() {
  const { deaths, kind } = state.report;
  const cards = state.reveal && deaths.length
    ? deaths.map((i) => `${nameOf(i)} เป็น${ROLES[state.players[i].role].name}`).join(' · ')
    : aliveLine();
  const ending = state.hunter == null && G.winnerOf(state.players);
  const label = state.hunter != null ? 'นายพรานขอยิงก่อนตาย' : ending ? 'ดูผลเกม' : state.report.after === 'day' ? 'เริ่มคุยกัน' : `เข้าคืนที่ ${state.night + 1}`;
  return screen(reportTitle(), cards,
    village((i) => ({ on: deaths.includes(i) ? true : null, badge: deadBadge(i) }), 'หมู่บ้าน'), [
      kind !== 'dawn' && btn('แตะผิด เลิกทำ', () => go(G.undo(state))),
      btn(label, () => { sound.unlock(); go(G.continueGame(state)); }, { main: true, key: 'ok' }),
    ]);
}

function hunterScreen() {
  return screen(`${nameOf(state.hunter)} เป็นนายพราน`, 'เลือกหนึ่งคนให้ตายตามไปด้วย',
    village((i) => (state.players[i].alive
      ? { pick: choose(i), on: selected === i }
      : { badge: i === state.hunter ? 'hunter' : deadBadge(i) }), 'เลือกเป้าหมายของนายพราน'),
    [btn(selected == null ? 'เลือกเป้าหมายก่อน' : `ยิง ${nameOf(selected)}`, () => go(G.shoot(state, selected)), { main: true, disabled: selected == null, key: 'ok' })]);
}

/* ---------- day ---------- */

const secondsLeft = () => (timer.endsAt ? Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)) : timer.left);
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function toggleTimer() {
  sound.unlock();
  const left = secondsLeft();
  timer = timer.endsAt ? { left, endsAt: null } : { left, endsAt: Date.now() + (left || 60) * 1000 };
  render();
}

setInterval(() => {
  if (state?.phase !== 'day' || !timer.endsAt) return;
  const left = secondsLeft();
  if (left === 0) {
    timer = { left: 0, endsAt: null };
    sound.bell();
    if (auto()) sound.say('time-up');
    render();
    return;
  }
  const face = $app.querySelector('.clock');
  if (face) face.textContent = clock(left);
}, 250);

function dayScreen() {
  const left = secondsLeft();
  const done = setup.minutes > 0 && left === 0;
  const picked = selected != null;
  const parts = screen(done ? 'หมดเวลา โหวตได้เลย' : `วันที่ ${state.night} ใครคือหมาป่า`,
    `${aliveLine()} · นับสามแล้วชี้พร้อมกัน แตะบ้านของคนที่ถูกชี้มากที่สุด`,
    village((i) => (state.players[i].alive ? { pick: choose(i), on: selected === i } : { badge: deadBadge(i) }), 'เลือกคนที่ถูกโหวต'), [
      picked && btn('ดูไพ่อีกครั้ง', () => cardDialog(selected)),
      btn(picked ? `โหวต ${nameOf(selected)} ออก` : 'ไม่มีใครถูกโหวตออก', () => go(G.vote(state, selected)), { main: picked, key: 'ok' }),
    ]);
  if (setup.minutes > 0) {
    parts[0].append(h('div', { class: 'timer' }, h('span', { class: 'clock', role: 'timer' }, clock(left)),
      btn(timer.endsAt ? 'หยุดเวลา' : left ? 'จับเวลา' : 'ต่ออีก 1 นาที', toggleTimer, { key: 'timer' })));
  }
  return parts;
}

function overScreen() {
  const wolves = state.players.filter((p) => p.role === 'wolf').map((p) => p.name).join(', ');
  return screen(overTitle(), `หมาป่าคือ ${wolves}`,
    village((i) => ({ badge: state.players[i].role, note: ROLES[state.players[i].role].name }), 'บทบาทของทุกคน'),
    [btn('ย้อนดูทั้งเกม', recapDialog), btn('เล่นอีกรอบ', () => go(null), { main: true })]);
}

/* ---------- dialogs ---------- */

function openDialog(...children) {
  $dialog.replaceChildren(...children.filter(Boolean));
  if (!$dialog.open) $dialog.showModal();
}
const closeButton = (label = 'ปิด') => btn(label, () => $dialog.close());
$dialog.addEventListener('close', () => { $dialog.replaceChildren(); render(); });

function cardDialog(i) {
  const seen = () => {
    if (state.phase !== 'deal' || state.players[i].seen) return;
    state = G.markSeen(state, i);
    store(GAME_KEY, JSON.stringify(state));
  };
  const data = G.cardFor(state, i);
  const link = new URL(`role.html#${G.encodeCard(data)}`, location.href).href;
  const qr = h('div', { class: 'qr' },
    h('div', { html: qrToSvg(encodeQr(link), { label: 'คิวอาร์ไพ่ของผู้เล่นคนนี้' }) }),
    h('p', {}, 'สแกนเพื่อดูไพ่บนโทรศัพท์ของตัวเอง ใครสแกนก็เห็นไพ่ใบนี้'));
  const hereBtn = btn('ดูบนเครื่องนี้แทน', () => {
    hereBtn.remove();
    qr.replaceWith(roleCard(data, seen));
  });
  // A scan happens on another device, so the button is how the player says it worked.
  const doneBtn = btn('เสร็จแล้ว', () => { seen(); $dialog.close(); }, { main: true });
  openDialog(h('h2', {}, `ไพ่ของ ${nameOf(i)}`), h('p', {}, 'ให้เจ้าของบ้านดูคนเดียว คนอื่นหันไปทางอื่น'),
    qr, h('div', { class: 'row' }, hereBtn, doneBtn));
}

function recapDialog() {
  const lines = state.log.map((entry) => {
    const died = entry.deaths.length ? `${namesOf(entry.deaths)} ตาย` : 'ไม่มีใครตาย';
    if (entry.kind === 'vote') return h('li', {}, h('b', {}, `วันที่ ${entry.night}`), entry.deaths.length ? `โหวต ${namesOf(entry.deaths)} ออก` : 'ไม่มีใครถูกโหวตออก');
    if (entry.kind === 'shot') return h('li', {}, h('b', {}, 'นายพราน'), `ยิง ${namesOf(entry.deaths)}`);
    const did = [
      entry.guard != null && `บอดี้การ์ดคุ้มกัน ${nameOf(entry.guard)}`,
      entry.wolf != null && `หมาป่าล่า ${nameOf(entry.wolf)}`,
      entry.heal && `แม่มดช่วย ${nameOf(entry.wolf)}`,
      entry.witch != null && `แม่มดวางยา ${nameOf(entry.witch)}`,
      entry.seer != null && `ผู้หยั่งรู้ส่อง ${nameOf(entry.seer)}`,
      died,
    ].filter(Boolean);
    return h('li', {}, h('b', {}, `คืนที่ ${entry.night}`), did.join(' · '));
  });
  openDialog(h('h2', {}, 'ย้อนดูทั้งเกม'), h('ol', { class: 'recap' }, ...lines), h('div', { class: 'row' }, closeButton()));
}

$('rulesBtn').addEventListener('click', () => {
  if (state?.phase === 'night' && !paused) { paused = true; enter(); }
  openDialog(h('h2', {}, 'วิธีเล่น'),
    h('ol', { class: 'rules' },
      h('li', {}, h('b', {}, 'แจกไพ่'), 'แต่ละคนแตะบ้านตัวเอง แล้วสแกนคิวอาร์ไปดูไพ่ลับบนโทรศัพท์ หรือดูบนเครื่องนี้ก็ได้'),
      h('li', {}, h('b', {}, 'กลางคืน'), 'วางเครื่องไว้กลางวงแล้วหลับตาทุกคน เครื่องเรียกทีละบทบาท คนที่ถูกเรียกลืมตา แตะเลือกบ้านบนจอ แล้วหลับตา'),
      h('li', {}, h('b', {}, 'กลางวัน'), 'ดูว่าใครตาย คุยกันหาหมาป่า แล้วชี้พร้อมกันเพื่อโหวตหนึ่งคนออก คนตายห้ามพูด'),
      h('li', {}, h('b', {}, 'จบเกม'), 'ชาวบ้านชนะเมื่อหมาป่าตายหมด หมาป่าชนะเมื่อเหลือจำนวนเท่ากับหรือมากกว่าคนอื่นที่เหลือ')),
    h('ul', { class: 'role-list' }, ...G.ROLE_IDS.map((r) => h('li', {}, h('span', { class: 'mini', html: emblem(r) }),
      h('span', { class: 'role-text' }, h('b', {}, ROLES[r].name), h('small', {}, ROLES[r].job))))),
    h('div', { class: 'row' }, closeButton('เข้าใจแล้ว')));
});

$('newBtn').addEventListener('click', () => {
  if (state.phase === 'over') { go(null); return; }
  openDialog(h('h2', {}, 'เลิกเกมนี้แล้วเริ่มใหม่ไหม'), h('p', {}, 'ไพ่ที่แจกไปแล้วจะใช้ไม่ได้ แต่ชื่อทุกคนยังอยู่'),
    h('div', { class: 'row' }, closeButton('เล่นต่อ'), btn('เริ่มใหม่', () => { go(null); $dialog.close(); }, { main: true })));
});

/* ---------- drawing ---------- */

const SCREENS = { deal: dealScreen, night: nightScreen, report: reportScreen, hunter: hunterScreen, day: dayScreen, over: overScreen };

function timeOfDay() {
  if (!state || state.phase === 'deal') return 'dusk';
  if (state.phase === 'night') return 'night';
  if (state.phase === 'over' && state.winner === 'wolf') return 'night';
  return 'day';
}

function render() {
  const focused = document.activeElement?.dataset?.key;
  const scroll = $app.scrollTop;
  document.body.dataset.time = timeOfDay();
  document.body.dataset.screen = state?.phase ?? 'setup';
  $('gameNo').textContent = state ? `เกม #${state.id}` : '';
  $('newBtn').hidden = !state;
  $app.replaceChildren(...(state ? SCREENS[state.phase]() : setupScreen()));
  $app.scrollTop = scroll;
  fit();
  if (focused && !$dialog.open) $app.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
}

/** Makes the houses as large as the room allows without scrolling. */
function fit() {
  const box = $app.querySelector('.village');
  if (!box) return;
  const n = state.players.length;
  const { width, height } = box.getBoundingClientRect();
  let best = { size: 0, cols: 3 };
  for (let cols = 2; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const size = Math.min((width - (cols - 1) * 8) / cols, (height - (rows - 1) * 8) / rows / 1.3, 190);
    if (size > best.size) best = { size, cols };
  }
  box.style.setProperty('--cols', best.cols);
  // Notes under some houses add height that only the finished layout shows.
  for (let size = Math.floor(best.size); ; size -= 4) {
    box.style.setProperty('--tile', `${Math.max(size, 44)}px`);
    if (size <= 44 || box.scrollHeight <= box.clientHeight) return;
  }
}
addEventListener('resize', fit);

/** A phone that locks itself mid-night would stop the game. */
let lock = null;
async function keepAwake() {
  try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed here */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (state) keepAwake(); return; }
  if (state?.phase === 'night' && !paused) { paused = true; enter(); }
});

$('scene').innerHTML = scene;
sound.loadVoice(() => { if (!$dialog.open) enter(); });
enter();
