import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { games } from '../games.js';

const inRepo = (path) => existsSync(new URL(`../${path}`, import.meta.url));

test('game ids are unique', () => {
  assert.equal(new Set(games.map((game) => game.id)).size, games.length);
});

for (const game of games) {
  test(`${game.id} is complete and its files exist`, () => {
    assert.match(game.id, /^[a-z0-9-]+$/);
    for (const field of ['title', 'subtitle', 'lang', 'description']) {
      assert.ok(game[field], `missing ${field}`);
    }
    assert.ok(game.facts.length > 0, 'missing facts');
    assert.ok(inRepo(game.cover), `missing ${game.cover}`);
    if (!game.url.startsWith('https://')) {
      assert.ok(inRepo(`${game.url}index.html`), `missing ${game.url}index.html`);
    }
  });
}
