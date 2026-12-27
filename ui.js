import { newMatch, play, predictor, randomMove } from "./game.js";

const $ = (selector) => document.querySelector(selector);
const picks = [...document.querySelectorAll("[data-move]")];
const SAY = { win: "You win the round.", lose: "You lose the round.", tie: "Tie. No point." };
const LETTER = { win: "W", lose: "L", tie: "T" };

let rival = "random";
let match = newMatch();
let habits = predictor();
let socket = null;
let connected = false; // two players are in the room
let chosen = null; // my hidden pick in an online round

function render(message) {
  const last = match.rounds.at(-1);
  const online = rival === "friend";
  $("#you").textContent = match.you;
  $("#them").textContent = match.them;
  $("#rival-name").textContent = online ? "Friend" : "Computer";

  $("#mine").setAttribute("href", `#${chosen ?? last?.mine ?? "none"}`);
  $("#theirs").setAttribute("href", `#${chosen ? "none" : last?.theirs ?? "none"}`);
  $("#mine-name").textContent = chosen ?? last?.mine ?? "Your pick";
  $("#theirs-name").textContent = (!chosen && last?.theirs) || "Their pick";

  const over = match.winner && (match.winner === "you" ? "You win the match!" : `${online ? "Your friend" : "The computer"} wins the match.`);
  const result = $("#result");
  result.textContent = message ?? over ?? (last ? SAY[last.outcome] : "Pick a hand to start.");
  result.dataset.outcome = !message && last ? (match.winner ? (match.winner === "you" ? "win" : "lose") : last.outcome) : "";

  const blocked = Boolean(match.winner) || (online && (!connected || chosen !== null));
  picks.forEach((button) => button.setAttribute("aria-disabled", String(blocked)));
  $("#again").hidden = online && !match.winner;

  $("#history").replaceChildren(
    ...match.rounds.map((round, i) => {
      const item = document.createElement("li");
      item.className = round.outcome;
      item.textContent = LETTER[round.outcome];
      item.title = `Round ${i + 1}: ${round.mine} against ${round.theirs}, ${round.outcome}`;
      item.setAttribute("aria-label", item.title);
      return item;
    }),
  );
}

function reveal() {
  const arena = $(".arena");
  arena.classList.remove("shown");
  void arena.offsetWidth; // restart the animation
  arena.classList.add("shown");
}

function choose(move) {
  if (match.winner) return;
  if (rival === "friend") {
    if (!connected || chosen) return;
    chosen = move;
    socket.emit("choose", move);
    return render("Waiting for your friend.");
  }
  const theirs = rival === "learner" ? habits.move() : randomMove();
  habits.learn(move);
  match = play(match, move, theirs);
  render();
  reveal();
}

function reset() {
  match = newMatch();
  chosen = null;
  render();
}

// --- online play: needs server/server.js, so it is loaded only when asked for ---

function loadClient() {
  return new Promise((resolve, reject) => {
    if (window.io) return resolve();
    const script = document.createElement("script");
    script.src = "socket.io/socket.io.js";
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error("no server"));
    };
    document.head.append(script);
  });
}

async function goOnline() {
  if (socket) return true;
  try {
    await loadClient();
  } catch {
    $("#lobby").hidden = true;
    $("#room-status").textContent =
      "This copy of the page has no game server. Run “docker compose up” from the repository to play a friend.";
    return false;
  }
  socket = window.io();
  socket.on("start", () => {
    connected = true;
    $("#invite").hidden = true;
    $("#lobby").hidden = true;
    $("#room-status").textContent = "Your friend is here. Pick a hand.";
    reset();
  });
  socket.on("friend-chose", () => ($("#room-status").textContent = "Your friend has picked."));
  socket.on("round", (next) => {
    match = next;
    chosen = null;
    $("#room-status").textContent = "Playing against your friend.";
    render();
    reveal();
  });
  socket.on("friend-left", () => leaveRoom("Your friend left the room."));
  socket.on("disconnect", () => leaveRoom("Connection lost. Create or join a room again."));
  return true;
}

function leaveRoom(why = "") {
  connected = false;
  $("#lobby").hidden = false;
  $("#invite").hidden = true;
  $("#room-status").textContent = why;
  reset();
}

async function join(code) {
  if (!(await goOnline())) return;
  const answer = await socket.emitWithAck("join", code);
  if (answer.error) $("#room-status").textContent = answer.error;
}

$("#create").addEventListener("click", async () => {
  if (!(await goOnline())) return;
  const { code, error } = await socket.emitWithAck("create");
  if (error) return ($("#room-status").textContent = error);
  const link = `${location.origin}${location.pathname}?room=${code}`;
  $("#link").textContent = link;
  $("#link").href = link;
  $("#invite").hidden = false;
  $("#room-status").textContent = `Room ${code}. Waiting for your friend.`;
});
$("#copy").addEventListener("click", async () => {
  await navigator.clipboard.writeText($("#link").href);
  $("#room-status").textContent = "Link copied.";
});
$("#join").addEventListener("submit", (event) => {
  event.preventDefault();
  join($("#code").value.trim());
});

document.querySelectorAll("[name=rival]").forEach((radio) =>
  radio.addEventListener("change", () => {
    if (rival === "friend") {
      socket?.disconnect();
      socket = null;
      connected = false;
    }
    rival = radio.value;
    habits = predictor();
    $("#online").hidden = rival !== "friend";
    $("#lobby").hidden = false;
    $("#invite").hidden = true;
    $("#room-status").textContent = "";
    reset();
  }),
);

picks.forEach((button) => button.addEventListener("click", () => choose(button.dataset.move)));
$("#again").addEventListener("click", () => (rival === "friend" ? socket.emit("rematch") : reset()));
document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.target.closest("input[type=text], #code")) return;
  const button = picks.find((pick) => pick.getAttribute("aria-keyshortcuts") === event.key.toLowerCase());
  if (button) choose(button.dataset.move);
});

const invited = new URLSearchParams(location.search).get("room");
if (invited) {
  const friend = document.querySelector("[value=friend]");
  friend.checked = true;
  friend.dispatchEvent(new Event("change"));
  join(invited);
}
render();
