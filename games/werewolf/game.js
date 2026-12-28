/** Rules of the game. Pure functions on plain state, no DOM. */

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 16;
export const MAX_NAME = 16;

export const ROLES = {
  wolf: { name: 'หมาป่า', team: 'wolf', job: 'ทุกคืนตื่นมาเลือกเหยื่อกับพวก แล้วแกล้งเป็นชาวบ้านตอนกลางวัน' },
  seer: { name: 'ผู้หยั่งรู้', team: 'village', job: 'ทุกคืนส่องได้หนึ่งคนว่าเป็นหมาป่าหรือไม่' },
  guard: { name: 'บอดี้การ์ด', team: 'village', job: 'ทุกคืนคุ้มกันได้หนึ่งคน รวมถึงตัวเอง แต่ห้ามซ้ำคนเดิมสองคืนติด' },
  witch: { name: 'แม่มด', team: 'village', job: 'มียาช่วยชีวิตหนึ่งขวดและยาพิษหนึ่งขวด ใช้ได้ขวดละครั้งทั้งเกม' },
  hunter: { name: 'นายพราน', team: 'village', job: 'เมื่อตาย จะยิงใครก็ได้หนึ่งคนให้ตายตาม' },
  villager: { name: 'ชาวบ้าน', team: 'village', job: 'ไม่มีพลังพิเศษ ใช้คำพูดและสายตาหาตัวหมาป่าให้เจอ' },
};
export const ROLE_IDS = Object.keys(ROLES);
export const SPECIALS = ['seer', 'guard', 'witch', 'hunter'];
/** The order in which roles wake at night. The witch must follow the wolves. */
export const NIGHT_ORDER = ['guard', 'wolf', 'witch', 'seer'];

export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function recommendedRoles(n) {
  return {
    wolf: n <= 6 ? 1 : n <= 10 ? 2 : n <= 14 ? 3 : 4,
    seer: 1,
    guard: n >= 6 ? 1 : 0,
    witch: n >= 9 ? 1 : 0,
    hunter: n >= 8 ? 1 : 0,
  };
}

export function villagerCount(n, roles) {
  return n - roles.wolf - SPECIALS.reduce((sum, r) => sum + roles[r], 0);
}

export function maxWolves(n) {
  return Math.ceil(n / 2) - 1;
}

export function rolesValid(n, roles) {
  return roles.wolf >= 1 && roles.wolf <= maxWolves(n) && villagerCount(n, roles) >= 0;
}

/** Trims names, fills blanks and numbers duplicates, since names are read aloud. */
export function cleanNames(names) {
  const used = new Set();
  return names.map((raw, i) => {
    const base = raw.trim().slice(0, MAX_NAME) || `บ้าน ${i + 1}`;
    let name = base;
    for (let k = 2; used.has(name); k++) name = `${base} ${k}`;
    used.add(name);
    return name;
  });
}

export function newGame(names, roles, options = {}, rng = Math.random) {
  const n = names.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error('bad player count');
  if (!rolesValid(n, roles)) throw new Error('bad role set');
  const deck = ['wolf', ...SPECIALS].flatMap((r) => Array(roles[r]).fill(r));
  while (deck.length < n) deck.push('villager');
  const dealt = shuffle(deck, rng);
  return {
    v: 1,
    id: String(1000 + Math.floor(rng() * 9000)),
    phase: 'deal',
    players: cleanNames(names).map((name, i) => ({ name, role: dealt[i], alive: true, seen: false })),
    reveal: options.reveal ?? true,
    peace: options.peace ?? false,
    night: 0,
    step: 0,
    stage: null,
    acts: {},
    lastGuard: null,
    heal: true,
    poison: true,
    report: null,
    hunter: null,
    winner: null,
    log: [],
    prev: null,
  };
}

export const allSeen = (s) => s.players.every((p) => p.seen);
export const hasRole = (s, role) => s.players.some((p) => p.role === role);
export const roleAwake = (s, role) => s.players.some((p) => p.alive && p.role === role);
export const isPeaceNight = (s) => s.peace && s.night === 1;

export function markSeen(s, i) {
  return { ...s, players: s.players.map((p, k) => (k === i ? { ...p, seen: true } : p)) };
}

/**
 * Roles to call tonight. When roles stay secret after death, a dead role is
 * still called, or skipping it would tell everyone who died.
 */
export function nightSteps(s) {
  return NIGHT_ORDER.filter((role) => hasRole(s, role)
    && (roleAwake(s, role) || !s.reveal)
    && !(isPeaceNight(s) && (role === 'guard' || role === 'witch')));
}

export const currentRole = (s) => (s.phase === 'night' ? nightSteps(s)[s.step] : null);

export function startNight(s) {
  return { ...s, phase: 'night', night: s.night + 1, step: 0, stage: 'sleep', acts: {}, report: null, hunter: null, prev: null };
}

/** Whether the role that is awake may point at player i. */
export function canTarget(s, role, i) {
  const p = s.players[i];
  if (!p || !p.alive) return false;
  if (role === 'wolf') return !isPeaceNight(s) && p.role !== 'wolf';
  if (role === 'guard') return i !== s.lastGuard;
  if (role === 'witch') return s.poison && p.role !== 'witch';
  if (role === 'seer') return p.role !== 'seer';
  return true;
}

export function victimKnownToWitch(s) {
  return s.heal ? s.acts.wolf ?? null : null;
}

/** Records tonight's choice. target may be null where the role may pass. */
export function act(s, target, { heal = false } = {}) {
  const role = currentRole(s);
  if (s.stage !== 'act' || !roleAwake(s, role)) throw new Error('nobody to act');
  if (target != null && !canTarget(s, role, target)) throw new Error('bad target');
  const mustPick = role === 'seer' || (role === 'wolf' && !isPeaceNight(s));
  if (target == null && mustPick) throw new Error('target needed');
  const acts = { ...s.acts, [role]: target };
  if (role === 'witch') acts.heal = heal && victimKnownToWitch(s) != null;
  return { ...s, acts, stage: role === 'seer' ? 'result' : 'close' };
}

export const closeEyes = (s) => ({ ...s, stage: 'close' });

/** From 'sleep' to the first role, from 'close' to the next one or to dawn. */
export function advanceNight(s) {
  if (s.stage === 'sleep') return { ...s, stage: 'act' };
  if (s.step + 1 < nightSteps(s).length) return { ...s, step: s.step + 1, stage: 'act' };
  return dawn(s);
}

function kill(s, deaths) {
  const players = s.players.map((p, i) => (deaths.includes(i) ? { ...p, alive: false } : p));
  const hunter = deaths.find((i) => s.players[i].role === 'hunter') ?? null;
  return { ...s, players, hunter: players.some((p) => p.alive) ? hunter : null };
}

function dawn(s) {
  const { wolf = null, guard = null, witch = null, heal = false } = s.acts;
  const deaths = [];
  if (wolf != null && wolf !== guard && !heal) deaths.push(wolf);
  if (witch != null && !deaths.includes(witch)) deaths.push(witch);
  // Names are announced in seat order, so the order does not tell the cause.
  deaths.sort((a, b) => a - b);
  return {
    ...kill(s, deaths),
    phase: 'report',
    stage: null,
    report: { kind: 'dawn', deaths, after: 'day' },
    lastGuard: guard,
    heal: s.heal && !heal,
    poison: s.poison && witch == null,
    log: [...s.log, { kind: 'night', night: s.night, ...s.acts, deaths }],
  };
}

export function winnerOf(players) {
  const alive = players.filter((p) => p.alive);
  const wolves = alive.filter((p) => p.role === 'wolf').length;
  if (alive.length === 0) return 'none';
  if (wolves === 0) return 'village';
  if (wolves * 2 >= alive.length) return 'wolf';
  return null;
}

/** Leaves a report: the hunter shoots first, then the game ends or goes on. */
export function continueGame(s) {
  if (s.hunter != null) return { ...s, phase: 'hunter' };
  const winner = winnerOf(s.players);
  if (winner) return { ...s, phase: 'over', winner, prev: null };
  if (s.report.after === 'day') return { ...s, phase: 'day', report: null, prev: null };
  return startNight(s);
}

const remember = (s) => ({ ...s, prev: null });

/** target null means that the village sent nobody away. */
export function vote(s, target) {
  if (s.phase !== 'day' || (target != null && !s.players[target]?.alive)) throw new Error('bad vote');
  const deaths = target == null ? [] : [target];
  return {
    ...kill(s, deaths),
    phase: 'report',
    report: { kind: 'vote', deaths, after: 'night' },
    log: [...s.log, { kind: 'vote', night: s.night, deaths }],
    prev: remember(s),
  };
}

export function shoot(s, target) {
  if (s.phase !== 'hunter' || !s.players[target]?.alive) throw new Error('bad shot');
  return {
    ...kill(s, [target]),
    phase: 'report',
    hunter: null,
    report: { kind: 'shot', deaths: [target], after: s.report.after },
    log: [...s.log, { kind: 'shot', night: s.night, deaths: [target] }],
    prev: remember(s),
  };
}

export const undo = (s) => s.prev ?? s;

/* ---------- save ---------- */

const PHASES = ['deal', 'night', 'report', 'hunter', 'day', 'over'];

export function parseSaved(raw) {
  try {
    const s = JSON.parse(raw);
    const ok = s?.v === 1 && PHASES.includes(s.phase) && Array.isArray(s.players)
      && s.players.length >= MIN_PLAYERS && s.players.length <= MAX_PLAYERS
      && s.players.every((p) => typeof p.name === 'string' && ROLES[p.role] && typeof p.alive === 'boolean')
      && Array.isArray(s.log) && s.acts && typeof s.acts === 'object';
    return ok ? s : null;
  } catch {
    return null;
  }
}

/* ---------- role card for a player's own phone ---------- */

export function cardFor(s, i) {
  const { name, role } = s.players[i];
  const mates = role === 'wolf'
    ? s.players.filter((p, k) => k !== i && p.role === 'wolf').map((p) => p.name)
    : [];
  return { game: s.id, name, role, mates };
}

export function encodeCard({ game, name, role, mates }) {
  const bytes = new TextEncoder().encode(JSON.stringify([game, name, ROLE_IDS.indexOf(role), ...mates]));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeCard(code) {
  try {
    const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    const [game, name, roleId, ...mates] = data;
    const role = ROLE_IDS[roleId];
    if (!/^\d{4}$/.test(game) || !role || mates.length >= MAX_PLAYERS) return null;
    if (![name, ...mates].every((t) => typeof t === 'string' && t && t.length <= MAX_NAME + 4)) return null;
    return { game, name, role, mates };
  } catch {
    return null;
  }
}
