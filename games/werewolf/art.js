/** The paintings, as HTML strings. Nothing here comes from user input. */

const HOUSES = 12;
const picture = (file, size, cls = '') => `<img class="pic ${cls}" src="art/${file}.webp" alt="" width="${size}" height="${size}" decoding="sync" draggable="false">`;

/** Players past the twelfth get a mirrored house. */
export const house = (i) => picture(`house-${i % HOUSES}`, 384, i >= HOUSES ? 'mirror' : '');
export const portrait = (role) => picture(`role-${role}`, 500);

/** Three scratches across the card of a dead player. */
export const claws = `<svg class="claws" viewBox="0 0 100 100" aria-hidden="true"><path d="M20 12c10 20 17 48 19 78-9-24-19-50-24-74zM47 7c8 24 12 52 11 84-7-28-14-56-17-82zM74 12c5 20 6 44 2 70-3-24-7-46-9-68z"/></svg>`;

export const scene = ['dusk', 'night', 'day'].map((time) => `<div class="sky ${time}"></div>`).join('');

/** Fetches every picture up front, so that none pops in during a game. */
export function loadArt() {
  const files = [...Array(HOUSES).keys()].map((i) => `house-${i}`)
    .concat(['wolf', 'seer', 'guard', 'witch', 'hunter', 'villager'].map((r) => `role-${r}`), ['sky-night', 'sky-day']);
  loadArt.held = files.map((file) => Object.assign(new Image(), { src: `art/${file}.webp` }));
}
