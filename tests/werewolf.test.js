import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as G from '../games/werewolf/game.js';

function make(roles, options = {}) {
  const count = (r) => roles.filter((x) => x === r).length;
  const set = Object.fromEntries(['wolf', ...G.SPECIALS].map((r) => [r, count(r)]));
  const s = G.newGame(roles.map((_, i) => `p${i}`), set, options);
  return { ...s, players: s.players.map((p, i) => ({ ...p, role: roles[i] })) };
}
/** Plays one night. choices: role -> target, plus heal. */
function night(s, choices = {}) {
  s = G.advanceNight(G.startNight(s));
  while (s.phase === 'night') {
    const role = G.currentRole(s);
    if (G.roleAwake(s, role)) s = G.act(s, choices[role] ?? null, { heal: choices.heal });
    s = G.advanceNight(G.closeEyes(s));
  }
  return s;
}
const FULL = ['wolf', 'wolf', 'seer', 'guard', 'witch', 'hunter', 'villager', 'villager', 'villager'];
const deaths = (s) => s.report.deaths;

test('recommended roles are valid for every player count', () => {
  for (let n = G.MIN_PLAYERS; n <= G.MAX_PLAYERS; n++) {
    const roles = G.recommendedRoles(n);
    assert.ok(G.rolesValid(n, roles), `${n}`);
    const dealt = G.newGame(Array(n).fill(''), roles).players;
    assert.equal(dealt.filter((p) => p.role === 'wolf').length, roles.wolf);
    assert.equal(new Set(dealt.map((p) => p.name)).size, n);
  }
});

test('names are trimmed and made unique', () => {
  assert.deepEqual(G.cleanNames([' ก ', 'ก', '', 'ก 2']), ['ก', 'ก 2', 'บ้าน 3', 'ก 2 2']);
});

test('the victim dies unless guarded or healed', () => {
  assert.deepEqual(deaths(night(make(FULL), { wolf: 6, seer: 0 })), [6]);
  assert.deepEqual(deaths(night(make(FULL), { wolf: 6, guard: 6, seer: 0 })), []);
  const healed = night(make(FULL), { wolf: 6, heal: true, seer: 0 });
  assert.deepEqual(deaths(healed), []);
  assert.equal(healed.heal, false);
});

test('poison works through the guard and only once', () => {
  let s = night(make(FULL), { wolf: 6, guard: 0, witch: 0, seer: 1 });
  assert.deepEqual(deaths(s), [0, 6]);
  s = G.advanceNight(G.startNight({ ...s, hunter: null }));
  assert.equal(G.canTarget(s, 'witch', 1), false);
});

test('illegal choices are refused', () => {
  let s = G.advanceNight(G.startNight({ ...make(FULL), lastGuard: 6 }));
  assert.throws(() => G.act(s, 6)); // guarded last night
  s = G.advanceNight(G.act(s, 3)); // guards self
  assert.throws(() => G.act(s, 1)); // wolf on wolf
  assert.throws(() => G.act(s, null));
});

test('dead roles are skipped only when cards are revealed', () => {
  for (const reveal of [true, false]) {
    const s = make(FULL, { reveal });
    s.players[2].alive = false;
    assert.equal(G.nightSteps(G.startNight(s)).includes('seer'), !reveal);
  }
});

test('nobody dies on a peaceful first night, but the seer wakes', () => {
  const s = make(FULL, { peace: true });
  assert.deepEqual(G.nightSteps(G.startNight(s)), ['wolf', 'seer']);
  assert.deepEqual(deaths(night(s, { seer: 0 })), []);
});

test('the hunter shoots before the winner is decided', () => {
  let s = { ...make(['wolf', 'hunter', 'villager', 'villager', 'villager']), phase: 'day', night: 1 };
  s.players[3].alive = s.players[4].alive = false;
  s = G.continueGame(G.vote(s, 1));
  assert.equal(s.phase, 'hunter'); // one wolf, one villager: wolves would have won
  s = G.continueGame(G.shoot(s, 0));
  assert.equal(s.winner, 'village');
});

test('a night shot leads to day and a vote leads to night', () => {
  let s = night(make(FULL), { wolf: 5, seer: 0 });
  s = G.continueGame(s);
  assert.equal(s.phase, 'hunter');
  s = G.continueGame(G.shoot(s, 6));
  assert.equal(s.phase, 'day');
  assert.equal(G.continueGame(G.vote(s, null)).phase, 'night');
});

test('winners', () => {
  const alive = (...roles) => roles.map((role) => ({ role, alive: true }));
  assert.equal(G.winnerOf(alive('wolf', 'villager')), 'wolf');
  assert.equal(G.winnerOf(alive('wolf', 'villager', 'seer')), null);
  assert.equal(G.winnerOf(alive('villager')), 'village');
  assert.equal(G.winnerOf([]), 'none');
});

test('undo takes back a vote', () => {
  const s = { ...make(FULL), phase: 'day', night: 1 };
  assert.deepEqual(G.undo(G.vote(s, 0)), { ...s, prev: null });
});

test('saved games survive a reload and bad ones are dropped', () => {
  const s = night(make(FULL), { wolf: 6, seer: 0 });
  assert.deepEqual(G.parseSaved(JSON.stringify(s)), s);
  for (const bad of [null, '', '{}', '{"v":1,"phase":"x"}']) assert.equal(G.parseSaved(bad), null);
});

test('a role card survives its link, and only wolves see mates', () => {
  const s = make(FULL);
  const card = G.cardFor({ ...s, players: s.players.map((p, i) => ({ ...p, name: `น้อง${i}` })) }, 0);
  assert.deepEqual(card.mates, ['น้อง1']);
  assert.deepEqual(G.decodeCard(G.encodeCard(card)), card);
  assert.deepEqual(G.cardFor(s, 2).mates, []);
  for (const bad of ['', '%%%', 'W10', 'bnVsbA']) assert.equal(G.decodeCard(bad), null);
});

test('random games always end', () => {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  for (let round = 0; round < 500; round++) {
    const n = 5 + (round % 12);
    let s = G.startNight(G.newGame(Array(n).fill(''), G.recommendedRoles(n), { reveal: round % 2 === 0, peace: round % 3 === 0 }));
    let moves = 0;
    while (s.phase !== 'over') {
      assert.ok(++moves < 2000);
      const alive = s.players.flatMap((p, i) => (p.alive ? [i] : []));
      if (s.phase === 'night') {
        const role = G.currentRole(s);
        if (s.stage === 'act' && G.roleAwake(s, role)) {
          const can = alive.filter((i) => G.canTarget(s, role, i));
          assert.ok(can.length || role !== 'seer' && role !== 'wolf' || G.isPeaceNight(s), `${role} is stuck`);
          s = G.act(s, can.length ? pick(can) : null, { heal: Math.random() < 0.5 });
        } else s = s.stage === 'act' || s.stage === 'result' ? G.closeEyes(s) : G.advanceNight(s);
      } else if (s.phase === 'report') s = G.continueGame(s);
      else if (s.phase === 'hunter') s = G.shoot(s, pick(alive));
      else s = G.vote(s, pick(alive));
    }
  }
});

test('every spoken line has a recording, and every role has its lines', () => {
  const source = readFileSync(new URL('../games/werewolf/sound.js', import.meta.url), 'utf8');
  const lines = [...source.match(/LINES = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const id of lines) assert.ok(existsSync(new URL(`../games/werewolf/voice/${id}.mp3`, import.meta.url)), id);
  for (const role of G.NIGHT_ORDER) assert.ok(lines.includes(role) && lines.includes(`${role}-close`), role);
});

test('every picture that the game shows exists', async () => {
  const { house, portrait } = await import('../games/werewolf/art.js');
  const html = [...Array(G.MAX_PLAYERS).keys()].map(house).concat(G.ROLE_IDS.map(portrait)).join('')
    + readFileSync(new URL('../games/werewolf/styles.css', import.meta.url), 'utf8');
  const files = new Set(html.match(/art\/[\w-]+\.webp/g));
  assert.ok(files.size >= 20);
  for (const file of files) assert.ok(existsSync(new URL(`../games/werewolf/${file}`, import.meta.url)), file);
});
