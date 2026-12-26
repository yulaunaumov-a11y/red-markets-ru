import test from "node:test";
import assert from "node:assert/strict";
import { fresh, stats } from "./rules.mjs";
import { prices, deal } from "./market.mjs";
import { card } from "./view.mjs";
test("229,329–330: расходы не попадают в труд", () => {
  let a = fresh();
  a.costs[7] = 30;
  a.gear = [{ upkeep: 4, price: 8, extra: 0 }];
  let b = fresh(),
    c = fresh();
  c.deps.push("Друг");
  const team = [a, b, c].map(stats);
  assert.deepEqual(
    team.map((s) => s.threshold),
    [3, 3, 4],
  );
  assert.equal(team[0].planned, 39);
  assert.deepEqual(
    prices({
      ...deal(),
      demand: 9,
      supply: 6,
      labor: team.reduce((v, s) => v + s.threshold, 0),
      risk: 9,
      upkeep: team.reduce((v, s) => v + s.upkeep, 0),
    }),
    [9, 9, 15, 25, 34, 49, 59],
  );
  a.spot = 1;
  assert.equal(stats(a).threshold, 4);
});
test("282: зона только при успешной атаке", () => {
  [
    "Правая нога",
    "Правая нога",
    "Левая нога",
    "Левая нога",
    "Правая рука",
    "Левая рука",
    "Корпус",
    "Корпус",
    "Корпус",
    "Голова",
  ].forEach((z, i) =>
    assert.ok(card("Удар", 10, i + 1, 2, false, true).includes(z)),
  );
  for (const args of [
    [1, 5, 0, false, true],
    [9, 5, 0, true, true],
    [5, 5, 2, false, true],
    [9, 5, 0, false, false],
  ])
    assert.ok(!card("Бросок", ...args).includes("Зона"));
});
test("Дело, переход в контракт без умножения цены на количество", async () => {
  const { draft, convert, proceeds } = await import("./job.mjs");
  const d = draft();
  assert.throws(() => convert(d));
  Object.assign(d, {
    goods: "Инсулин",
    buyer: "Врач",
    site: "Больница",
    team: ["a", "b"],
    lead: "a",
    legs: 3,
    qty: 4,
    demand: 7,
    supply: 5,
  });
  assert.equal(proceeds(d), 48);
  const c = convert(d);
  assert.equal(c.client, "Врач");
  assert.equal(c.phase, "setup");
  assert.equal(c.legs, 3);
  assert.equal(prices(c)[2], 12);
  assert.ok(c.notes.includes("Больница"));
  assert.deepEqual(c.team, d.team);
});
