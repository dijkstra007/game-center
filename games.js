// Every game on the site. Add an entry here to add a game; newest last.
//
// id       used in the play link (play.html?game=id); lowercase, digits, dashes
// url      a folder in this repo ("games/<id>/") or a full https:// address
// cover    a 4:3 picture in covers/
// lang     language of the title and description ("en", "th", ...)
// facts    two or three short facts shown under the title
// notice   optional credit or disclaimer, shown in the footer
export const games = [
  {
    id: 'codenames-th',
    title: 'เกมสายลับ',
    subtitle: 'Thai Codenames',
    lang: 'th',
    description: 'Two teams race to find their secret words from one-word clues. Share one screen, or send the key to the spymasters’ phones.',
    facts: ['Two teams', 'In Thai', 'Phone or computer'],
    url: 'https://dijkstra007.github.io/codenames-th/',
    cover: 'covers/codenames-th.jpg',
    notice: 'เกมสายลับ is an unofficial fan project, not affiliated with Czech Games Edition.',
  },
  {
    id: 'werewolf',
    title: 'เกมหมาป่า',
    subtitle: 'Thai Werewolf',
    lang: 'th',
    description: 'Find the werewolves before they eat the village. Everyone shares one screen, with secret roles on it or on each player’s own phone.',
    facts: ['5–16 players', 'In Thai', 'Phone or computer'],
    url: 'games/werewolf/',
    cover: 'covers/werewolf.jpg',
  },
];
