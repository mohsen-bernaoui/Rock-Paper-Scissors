// The rules, shared by the page and the two-player server.
export const MOVES = ["rock", "paper", "scissors"];
export const TARGET = 5;

const BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };

export const counterTo = (move) => MOVES.find((other) => BEATS[other] === move);

export function judge(mine, theirs) {
  if (!MOVES.includes(mine) || !MOVES.includes(theirs)) {
    throw new Error(`unknown move: ${mine} / ${theirs}`);
  }
  if (mine === theirs) return "tie";
  return BEATS[mine] === theirs ? "win" : "lose";
}

export const newMatch = () => ({ you: 0, them: 0, rounds: [], winner: null });

export function play(match, mine, theirs) {
  if (match.winner) return match;
  const outcome = judge(mine, theirs);
  const you = match.you + (outcome === "win" ? 1 : 0);
  const them = match.them + (outcome === "lose" ? 1 : 0);
  return {
    you,
    them,
    rounds: [...match.rounds, { mine, theirs, outcome }],
    winner: you === TARGET ? "you" : them === TARGET ? "them" : null,
  };
}

export const randomMove = (random = Math.random) => MOVES[Math.floor(random() * MOVES.length)];

// Counts what you tended to throw after your last two moves (or your last one),
// expects you to do it again, and plays the counter.
export function predictor(random = Math.random) {
  const seen = new Map();
  const history = [];
  const keys = () => [history.slice(-2), history.slice(-1), []].map((part) => part.join(">"));

  return {
    learn(move) {
      for (const key of new Set(keys())) {
        const counts = seen.get(key) ?? { rock: 0, paper: 0, scissors: 0 };
        counts[move] += 1;
        seen.set(key, counts);
      }
      history.push(move);
    },
    move() {
      for (const key of keys()) {
        const counts = seen.get(key);
        if (!counts) continue;
        const best = Math.max(...MOVES.map((move) => counts[move]));
        const likely = MOVES.filter((move) => counts[move] === best);
        return counterTo(likely[Math.floor(random() * likely.length)]);
      }
      return randomMove(random);
    },
  };
}
