// Two-player rooms. Holds no sockets, so it can be tested on its own.
import { randomInt } from "node:crypto";
import { MOVES, newMatch, play } from "../game.js";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_ROOMS = 1000;

export function createRooms() {
  const rooms = new Map();
  const seats = new Map(); // player id -> room code

  const newCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  const roomOf = (id) => rooms.get(seats.get(id));
  const otherIn = (room, id) => room.players.find((player) => player !== id);

  function leave(id) {
    const room = roomOf(id);
    seats.delete(id);
    if (!room) return null;
    const other = otherIn(room, id);
    if (other) seats.delete(other);
    rooms.delete(room.code);
    return other ?? null;
  }

  return {
    leave,
    create(id) {
      leave(id);
      if (rooms.size >= MAX_ROOMS) return { error: "The server is full. Try again later." };
      let code = newCode();
      while (rooms.has(code)) code = newCode();
      rooms.set(code, { code, players: [id], choices: new Map(), match: newMatch() });
      seats.set(id, code);
      return { code };
    },
    join(id, code) {
      const room = typeof code === "string" ? rooms.get(code.toUpperCase()) : undefined;
      if (!room) return { error: "No room with that code." };
      if (room.players.includes(id)) return { error: "This is your own room. Send the code to a friend." };
      if (room.players.length === 2) return { error: "That room already has two players." };
      leave(id);
      room.players.push(id);
      seats.set(id, room.code);
      return { code: room.code, other: room.players[0] };
    },
    // A choice stays secret until both players have made one.
    choose(id, move) {
      const room = roomOf(id);
      if (!room || room.players.length < 2 || !MOVES.includes(move) || room.match.winner) return null;
      if (room.choices.has(id)) return null;
      room.choices.set(id, move);
      const [first, second] = room.players;
      if (room.choices.size < 2) return { waiting: otherIn(room, id) };

      room.match = play(room.match, room.choices.get(first), room.choices.get(second));
      room.choices.clear();
      return { results: [[first, room.match], [second, flip(room.match)]] };
    },
    rematch(id) {
      const room = roomOf(id);
      if (!room || !room.match.winner) return null;
      room.match = newMatch();
      return room.players;
    },
  };
}

// The same match seen from the second player's chair.
function flip(match) {
  const swapped = { win: "lose", lose: "win", tie: "tie" };
  return {
    you: match.them,
    them: match.you,
    winner: match.winner && (match.winner === "you" ? "them" : "you"),
    rounds: match.rounds.map((r) => ({ mine: r.theirs, theirs: r.mine, outcome: swapped[r.outcome] })),
  };
}
