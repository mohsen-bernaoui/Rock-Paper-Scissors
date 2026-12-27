import { test } from "node:test";
import assert from "node:assert/strict";
import { MOVES, judge, newMatch, play, predictor, counterTo } from "../game.js";

test("each move beats exactly one, loses to one and ties itself", () => {
  for (const move of MOVES) {
    const outcomes = MOVES.map((other) => judge(move, other)).sort();
    assert.deepEqual(outcomes, ["lose", "tie", "win"]);
  }
  assert.equal(judge("rock", "scissors"), "win");
  assert.equal(judge("paper", "rock"), "win");
  assert.equal(judge("scissors", "paper"), "win");
});

test("an unknown move is rejected", () => {
  assert.throws(() => judge("lizard", "rock"), /unknown move/);
});

test("one call is one round, and a tie scores nobody", () => {
  const match = play(newMatch(), "rock", "rock");
  assert.deepEqual([match.you, match.them, match.rounds.length], [0, 0, 1]);
});

test("the match ends at five points and takes no more rounds", () => {
  let match = newMatch();
  for (let i = 0; i < 5; i++) match = play(match, "paper", "rock");
  assert.equal(match.winner, "you");
  assert.equal(play(match, "paper", "rock"), match);
});

test("play does not change the match it was given", () => {
  const before = newMatch();
  play(before, "rock", "scissors");
  assert.equal(before.rounds.length, 0);
});

test("the predictor counters a habit it has seen", () => {
  const guess = predictor(() => 0);
  for (let i = 0; i < 12; i++) guess.learn(MOVES[i % 3]);
  // rock, paper, scissors repeating: after ...paper, scissors comes rock
  assert.equal(guess.move(), counterTo("rock"));
});

test("the predictor still answers with no history", () => {
  assert.ok(MOVES.includes(predictor().move()));
});
