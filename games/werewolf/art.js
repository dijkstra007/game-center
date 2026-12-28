/** All drawings, as SVG strings. Nothing here comes from user input. */

const ROOFS = ['#d9472b', '#1f8a80', '#e39a1f', '#8a55b5', '#c23a63', '#3a6fc0'];

/** A Thai stilt house. Windows and colors change through CSS classes. */
export function house(i) {
  const roof = ROOFS[i % ROOFS.length];
  return `<svg class="house" viewBox="0 0 120 112" aria-hidden="true" style="--roof:${roof}">
  <ellipse class="h-shadow" cx="60" cy="106" rx="50" ry="5"/>
  <path class="h-post" d="M27 80h6v26h-6zM57 80h6v26h-6zM87 80h6v26h-6z"/>
  <path class="h-wall" d="M27 46h66l4 32H23z"/>
  <path class="h-line" d="M38 50l-2 28M82 50l2 28"/>
  <path class="h-window" d="M47 54h26v20H47z"/>
  <path class="h-frame" d="M60 54v20M45 54h30M45 74h30"/>
  <path class="h-deck" d="M17 77h86v6H17z"/>
  <path class="h-roof" d="M60 6C55 27 40 43 13 50c1-5 4-7 6-9l3 3C40 36 52 22 57 3l3 5 3-5c5 19 17 33 35 41l3-3c2 2 5 4 6 9C80 43 65 27 60 6z"/>
  <path class="h-roof" d="M60 14c5 17 16 29 35 34H25c19-5 30-17 35-34z"/>
  <path class="h-gable" d="M60 25c3 8 8 14 15 18H45c7-4 12-10 15-18z"/>
  <path class="h-boards" d="M43 56l34 16M43 72l34-16"/>
</svg>`;
}

const EMBLEMS = {
  wolf: `<path fill="var(--a)" d="M16 10l19 17h30l19-17 3 36-9 13-13 25-15 9-15-9-13-25-9-13z"/>
    <path fill="var(--b)" d="M22 22l10 10-8 9zM78 22L68 32l8 9zM50 50l13 24-13 13-13-13z"/>
    <path fill="var(--c)" d="M28 48l16 6-3 6c-6 0-11-5-13-12zM72 48l-16 6 3 6c6 0 11-5 13-12z"/>
    <path fill="var(--a)" d="M42 74h16l-8 9z"/>`,
  seer: `<path fill="var(--b)" d="M26 80h48l6 12H20z"/><circle cx="50" cy="46" r="38" fill="var(--a)"/>
    <path fill="var(--d)" d="M20 47c14-22 46-22 60 0-14 22-46 22-60 0z"/>
    <circle cx="50" cy="47" r="13" fill="var(--b)"/><circle cx="50" cy="47" r="5" fill="var(--c)"/>`,
  guard: `<path fill="var(--a)" d="M50 6c12 8 24 11 36 11 1 36-8 60-36 77C22 77 13 53 14 17 26 17 38 14 50 6z"/>
    <path fill="var(--b)" d="M50 19c8 5 16 7 24 8 0 26-6 41-24 53z"/>
    <path fill="var(--c)" d="M50 32l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/>`,
  witch: `<path fill="var(--b)" d="M38 6h24v10H38z"/><path fill="var(--d)" d="M42 16h16v20l24 42c4 8 0 14-8 14H26c-8 0-12-6-8-14l24-42z"/>
    <path fill="var(--a)" d="M31 55c10-6 24 6 38 0l13 23c4 8 0 14-8 14H26c-8 0-12-6-8-14z"/>
    <circle cx="42" cy="72" r="6" fill="var(--c)"/><circle cx="60" cy="79" r="4" fill="var(--c)"/><circle cx="57" cy="64" r="3" fill="var(--c)"/>`,
  hunter: `<path fill="none" stroke="var(--a)" stroke-width="9" stroke-linecap="round" d="M28 10c56 4 62 14 62 62"/>
    <path fill="none" stroke="var(--b)" stroke-width="3" d="M28 10l62 62"/>
    <path stroke="var(--b)" stroke-width="7" d="M16 84l56-56"/><path fill="var(--c)" d="M88 12l-6 26-20-20z"/>
    <path fill="var(--a)" d="M8 78l14-4 4 4-4 14-6-8z"/>`,
  villager: `<path fill="var(--b)" d="M30 52h40v14c0 13-9 24-20 24S30 79 30 66z"/>
    <path fill="var(--c)" d="M50 12c13 6 32 22 44 42-28 9-60 9-88 0 12-20 31-36 44-42z"/>
    <path fill="none" stroke="var(--a)" stroke-width="4" d="M50 13L34 58M50 13l16 45M18 45c20 7 44 7 64 0M31 29c12 4 26 4 38 0"/>`,
};

export function emblem(role, cls = '') {
  return `<svg class="emblem ${role} ${cls}" viewBox="0 0 100 100" aria-hidden="true">${EMBLEMS[role]}</svg>`;
}

const palm = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-3 0C0-40 2-70 9-96l6 2C9-66 6-36 6 0z"/>
  <path d="M12-96c-22-16-42-10-52 8 16-9 32-10 52-8zM12-96c-14-26-34-30-48-20 18 0 32 6 48 20zM12-96c22-16 42-10 52 8-16-9-32-10-52-8zM12-96c14-26 34-30 48-20-18 0-32 6-48 20zM12-96c-12 8-20 22-18 38 5-14 10-24 18-38zM12-96c12 8 20 22 18 38-5-14-10-24-18-38z"/></g>`;

export const scene = `<div class="stars"></div><div class="orb"></div>
<svg class="far" viewBox="0 0 1600 260" preserveAspectRatio="xMidYMax slice"><path d="M0 260V150c120-60 210-70 330-10 90-90 190-110 310-20 130-70 250-60 350 20 120-90 250-90 350-10 90-40 180-40 260 10v120z"/></svg>
<svg class="near" viewBox="0 0 1600 200" preserveAspectRatio="xMidYMax slice"><path d="M0 200V96c260-60 520-60 800-24s540 30 800-14v142z"/>${palm(150, 92, 1)}${palm(230, 84, 0.72)}${palm(1390, 88, 0.9)}${palm(1490, 80, 0.66)}${palm(700, 74, 0.55)}${palm(930, 80, 0.7)}</svg>
<div class="ground"></div>`;
