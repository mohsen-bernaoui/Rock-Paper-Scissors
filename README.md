# Rock Paper Scissors

[![CI](https://github.com/mohsen-bernaoui/Rock-Paper-Scissors/actions/workflows/ci.yml/badge.svg)](https://github.com/mohsen-bernaoui/Rock-Paper-Scissors/actions/workflows/ci.yml)

**[Play it now](https://mohsen-bernaoui.github.io/Rock-Paper-Scissors/)**

Play a random computer, a computer that learns your habits, or a friend who opens your room link.
Plain HTML, CSS and JavaScript, with a small Node and Socket.IO server for online play.

![A round against a friend](docs/online.png)

## What it does

- One click is one round. First to 5 points wins; a tie scores nothing.
- **A computer that reads you** remembers what you tended to play after your last two moves and counters it.
  Against a truly random player it can do no better than chance.
- **A friend online:** create a room, send the link, play. A pick stays on the server until both players
  have chosen, so neither browser can see the other's hand early.
- Keys `R`, `P`, `S`. Works with a keyboard and a screen reader, on a phone, in light and dark.

| Against the computer | On a phone, dark |
| --- | --- |
| ![Solo play](docs/solo.png) | ![Phone](docs/phone-dark.png) |

## Run it

The link above plays solo. Online play needs the server:

```bash
docker compose up --build   # http://localhost:3000
# or
npm ci && npm start
```

## Test it

```bash
npm test
```

The rules in [`game.js`](game.js) are shared by the page and the server. The room logic in
[`server/rooms.js`](server/rooms.js) holds no sockets, and [`tests/`](tests) drives the server with two real clients.

## History

This started as a first JavaScript exercise in which one click played a whole match and ties counted as
losses. Both are fixed.

## Licence

MIT
