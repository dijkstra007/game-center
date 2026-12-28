/** Small DOM helpers shared by the game and the role page. */
import { ROLES } from './game.js';
import { emblem } from './art.js';

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'html') node.innerHTML = value; // Only for drawings from art.js and qr.js.
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

/** A role card that shows its face only while it is held down. */
export function roleCard({ role, mates }, onSeen = () => {}) {
  const info = ROLES[role];
  const face = h('span', { class: 'card-face', 'aria-live': 'polite' });
  const card = h('button', { type: 'button', class: 'role-card' },
    h('span', { class: 'card-back' }, h('span', { class: 'card-moon' }), h('b', {}, 'กดค้างไว้เพื่อดู'), h('span', {}, 'ปล่อยเมื่อไหร่ ไพ่คว่ำทันที')),
    face);
  const show = (on) => {
    if (on === card.classList.contains('open')) return;
    card.classList.toggle('open', on);
    card.dataset.team = on ? info.team : '';
    face.replaceChildren(...(on ? [
      h('span', { class: 'card-art', html: emblem(role) }),
      h('b', {}, info.name),
      h('span', {}, info.job),
      role === 'wolf' && h('span', { class: 'mates' }, mates.length ? `พวกเดียวกัน: ${mates.join(', ')}` : 'คุณเป็นหมาป่าตัวเดียว'),
    ].filter(Boolean) : []));
    if (on) onSeen();
  };
  card.addEventListener('pointerdown', (e) => { if (e.button === 0) { card.setPointerCapture(e.pointerId); show(true); } });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) card.addEventListener(type, () => show(false));
  card.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); show(true); } });
  card.addEventListener('keyup', () => show(false));
  card.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => show(false));
  return card;
}
