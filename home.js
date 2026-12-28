import { games } from './games.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function card(game) {
  return el('a', { className: 'card', href: `play.html?game=${game.id}` },
    el('img', { src: game.cover, alt: '', width: 1200, height: 900 }),
    el('div', { className: 'card-text' },
      el('h2', {},
        el('span', { lang: game.lang, textContent: game.title }),
        el('small', { textContent: game.subtitle })),
      el('p', { textContent: game.description }),
      el('ul', {}, ...game.facts.map((fact) => el('li', { textContent: fact }))),
      el('span', { className: 'play', textContent: 'Play' })));
}

document.getElementById('games').append(...games.map(card));
document.getElementById('notices').append(
  ...games.filter((game) => game.notice).map((game) => el('p', { textContent: game.notice })));
