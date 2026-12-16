import test from "node:test";
import assert from "node:assert/strict";
import {
  makeCode,
  codeSchema,
  nameSchema,
  availableColor,
  validateJoin,
  canStart,
  COLORS
} from "./lobby";

test("Room codes have six valid characters", () => {
  for (let i = 0; i < 100; i++) {
    const code = makeCode();
    assert.equal(code.length, 6);
    assert.equal(codeSchema.parse(code), code);
  }
});

test("Room code input is normalized", () => {
  assert.equal(codeSchema.parse(" abc234 "), "ABC234");
});

test("Invalid display names are rejected", () => {
  assert.throws(() => nameSchema.parse(""));
  assert.throws(() => nameSchema.parse("A"));
  assert.throws(() => nameSchema.parse("a".repeat(21)));
});

test("Display names support Sinhala", () => {
  assert.equal(nameSchema.parse("කසුන්"), "කසුන්");
});

test("Duplicate names are rejected", () => {
  assert.throws(
    () => validateJoin(["Alex"], "alex"),
    /already taken/
  );
});

test("A ninth player cannot join", () => {
  assert.throws(
    () => validateJoin(["A", "B", "C", "D", "E", "F", "G", "H"], "Alex"),
    /full/
  );
});

test("Every player receives a unique color", () => {
  const players: Array<{ color: string }> = [];
  for (let i = 0; i < 8; i++) {
    players.push({ color: availableColor(players) });
  }
  assert.equal(new Set(players.map(p => p.color)).size, 8);
  assert.equal(players.length, COLORS.length);
  assert.throws(() => availableColor(players));
});

test("An empty room cannot start", () => {
  assert.equal(canStart([]), false);
});

test("Unready players prevent starting", () => {
  assert.equal(
    canStart([
      { ready: true, connected: true },
      { ready: false, connected: true }
    ]),
    false
  );
});

test("Disconnected players prevent starting", () => {
  assert.equal(
    canStart([
      { ready: true, connected: true },
      { ready: true, connected: false }
    ]),
    false
  );
});

test("One to eight ready players can start", () => {
  for (let count = 1; count <= 8; count++) {
    assert.equal(
      canStart(
        Array.from({ length: count }, () => ({
          ready: true,
          connected: true
        }))
      ),
      true
    );
  }
});

test("Group vs Group mode requires ready players on both teams", () => {
  assert.equal(
    canStart(
      [
        { ready: true, connected: true, team: "A" },
        { ready: true, connected: true, team: "A" }
      ],
      "TEAMS"
    ),
    false
  );
  assert.equal(
    canStart(
      [
        { ready: true, connected: true, team: "A" },
        { ready: true, connected: true, team: "B" }
      ],
      "TEAMS"
    ),
    true
  );
});


