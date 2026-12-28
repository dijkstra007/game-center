import { scene } from './art.js';
import { decodeCard } from './game.js';
import { h, roleCard } from './ui.js';

document.getElementById('scene').innerHTML = scene;

function render() {
  const card = decodeCard(location.hash.slice(1));
  document.getElementById('app').replaceChildren(...(card ? [
    h('h1', {}, card.name),
    h('p', {}, `ไพ่ของคุณในเกม #${card.game}`),
    roleCard(card),
    h('p', { class: 'fine' }, 'ถ้าเลขเกมไม่ตรงกับเครื่องกลาง แปลว่าเริ่มเกมใหม่แล้ว ให้สแกนอีกครั้ง'),
  ] : [
    h('h1', {}, 'ไม่พบไพ่'),
    h('p', {}, 'ลิงก์นี้ไม่ครบ ลองสแกนคิวอาร์จากเครื่องกลางอีกครั้ง'),
    h('a', { class: 'btn main', href: './' }, 'ไปที่เกม'),
  ]));
}

addEventListener('hashchange', render);
render();
