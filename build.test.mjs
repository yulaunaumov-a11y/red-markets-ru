import test from "node:test";
import assert from "node:assert/strict";
import * as R from "./rules.mjs";
test("Закалки и бюджеты", () => {
  let d = R.fresh();
  assert.equal(R.spots.length, 10);
  assert.equal(R.kits.length, 10);
  assert.equal(R.skills.length, 21);
  d.spot = 0;
  assert.equal(R.stats(d).skills, 22);
  d.spot = 8;
  assert.equal(R.stats(d).cash, 20);
  assert.equal(R.stats(d).refresh, 0);
  d.profs = [
    { name: "врач", rank: 1 },
    { name: "гонщик", rank: 1 },
  ];
  assert.equal(R.stats(d).skills, 17);
  d.specs = [{ name: "лук", base: 3, rank: 1 }];
  assert.ok(R.errors(d).join().includes("лук"));
});
test("Создание целиком", () => {
  const d = R.fresh();
  Object.assign(d, {
    name: "Дым",
    weak: "Риск",
    soft: "Дом",
    spot: 2,
    p: [2, 2, 2, 2, 2, 1],
    deps: ["А", "Б"],
  });
  d.s.fill(1, 0, 20);
  assert.deepEqual(R.errors(d), []);
  d.p[0]++;
  assert.ok(R.errors(d).length);
  d.p[0]--;
  d.s[0] = 3;
  assert.ok(R.errors(d).length);
});
