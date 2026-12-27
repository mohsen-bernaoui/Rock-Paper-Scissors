import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { io as connect } from "socket.io-client";
import { createApp } from "../server/server.js";

let app, url;
const clients = [];

before(async () => {
  app = createApp();
  await new Promise((done) => app.http.listen(0, done));
  url = `http://localhost:${app.http.address().port}`;
});
after(() => {
  clients.forEach((client) => client.close());
  app.io.close();
});

function player() {
  const socket = connect(url, { transports: ["websocket"] });
  clients.push(socket);
  return socket;
}
const next = (socket, event) => new Promise((done) => socket.once(event, done));

async function pair() {
  const host = player();
  const guest = player();
  const { code } = await host.emitWithAck("create");
  const started = Promise.all([next(host, "start"), next(guest, "start")]);
  await guest.emitWithAck("join", code.toLowerCase());
  await started;
  return { host, guest, code };
}

test("two players get one round, each from their own side", async () => {
  const { host, guest } = await pair();
  const results = Promise.all([next(host, "round"), next(guest, "round")]);
  host.emit("choose", "rock");
  guest.emit("choose", "scissors");
  const [mine, theirs] = await results;
  assert.deepEqual([mine.you, mine.them, mine.rounds[0].outcome], [1, 0, "win"]);
  assert.deepEqual([theirs.you, theirs.them, theirs.rounds[0].outcome], [0, 1, "lose"]);
});

test("the other player learns that you chose, not what", async () => {
  const { host, guest } = await pair();
  const told = new Promise((done) => guest.once("friend-chose", (...args) => done(args)));
  host.emit("choose", "paper");
  assert.deepEqual(await told, []);
});

test("a third player cannot join a full room", async () => {
  const { code } = await pair();
  const answer = await player().emitWithAck("join", code);
  assert.match(answer.error, /two players/);
});

test("leaving tells the other player", async () => {
  const { host, guest } = await pair();
  const told = next(host, "friend-left");
  guest.close();
  await told;
});

test("only the listed files are served", async () => {
  assert.equal((await fetch(`${url}/game.js`)).status, 200);
  assert.equal((await fetch(`${url}/server/server.js`)).status, 404);
  assert.equal((await fetch(`${url}/..%2Fpackage.json`)).status, 404);
});

test("a room code that is not text is refused, not fatal", async () => {
  const socket = player();
  for (const code of [{ toString: 1 }, null, 42, ["ABCD"]]) {
    assert.deepEqual(await socket.emitWithAck("join", code), { error: "No room with that code." });
  }
});
