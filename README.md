# Game Center

One website to find and play all my browser games. Plain HTML, CSS and JavaScript, with no build step.

## Games

| Game | Where it lives |
| --- | --- |
| เกมสายลับ (Thai Codenames) | Its own repo, [codenames-th](https://github.com/dijkstra007/codenames-th). The site opens the published version, so updates there show up here by themselves. |
| เกมหมาป่า (Thai Werewolf) | [games/werewolf](games/werewolf/). One shared screen, no server. The rules are in `game.js`, and `role.html` shows a player's card on their own phone. The paintings in `art/` and the night lines in `voice/` were made with ElevenLabs (voice: KhunArm). |

## Add a game

1. Put the game in `games/<id>/` with an `index.html`, or publish it somewhere with an `https://` address that allows being shown in a frame.
2. Add a 4:3 picture to `covers/`.
3. Add an entry to `games.js`.
4. Run `npm test` to check that nothing is missing.

## Run it locally

```bash
npm start
# then open http://localhost:8000
```

## Publish with GitHub Pages

In the repo's Settings > Pages, choose "Deploy from a branch", then `main` and `/ (root)`. Every push to `main` then updates the site.
