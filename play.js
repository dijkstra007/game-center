import { games } from './games.js';

const id = new URLSearchParams(location.search).get('game');
const game = games.find((entry) => entry.id === id);
const stage = document.getElementById('stage');
const title = document.getElementById('title');

if (game) {
  document.title = `${game.title} · Game Center`;
  title.textContent = game.title;
  title.lang = game.lang;

  const frame = document.createElement('iframe');
  frame.title = game.title;
  frame.allow = 'autoplay; clipboard-write; fullscreen; gamepad';
  // Keyboard controls only reach the game once its frame has focus.
  frame.addEventListener('load', () => frame.focus());
  frame.src = game.url;
  stage.append(frame);

  // iPhones have no full screen for page elements, so the button stays hidden there.
  if (document.fullscreenEnabled) {
    const button = document.getElementById('fullscreen');
    button.hidden = false;
    button.addEventListener('click', async () => {
      await stage.requestFullscreen();
      frame.focus();
    });
  }
} else {
  const message = document.createElement('p');
  message.className = 'message';
  message.textContent = 'That game isn’t here. Go back to all games to pick another.';
  stage.append(message);
}
