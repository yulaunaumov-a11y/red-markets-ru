import test from "node:test";
import assert from "node:assert/strict";
import { fresh } from "./rules.mjs";
import { render } from "./view.mjs";
test("Три листа, инициатива, шесть потенциалов", () => {
  let html = render(fresh(), 0, false);
  assert.equal(html.match(/data-cmd="tab:/g).length, 3);
  assert.equal(html.match(/data-cmd="potential:/g).length, 6);
  assert.ok(html.includes('data-cmd="initiative"'));
  assert.ok(!html.includes('data-k="font"'));
  assert.ok(render(fresh(), 2, false).includes("03 · Бюджет"));
});
test("Торг: шкала, одновременный сдвиг, закрытие", async () => {
  const { prices, move, deal, step } = await import("./market.mjs");
  let d = deal();
  Object.assign(d, {
    demand: 4,
    supply: 3,
    labor: 10,
    risk: 9,
    upkeep: 6,
    lead: "a",
    team: ["a", "b"],
  });
  assert.deepEqual(prices(d), [4, 4, 7, 17, 26, 33, 39]);
  assert.deepEqual(move(2, 7, 1, 1), [3, 6]);
  assert.deepEqual(move(4, 5, 2, 1), [5, 6]);
  step(d, "open", { ok: true, b: 4, rank: 0 });
  assert.equal(d.limit, 2);
  step(d, "start");
  step(d, "pitch", { ok: true });
  step(d, "client");
  assert.equal(d.phase, "break");
  step(d, "trick", { who: "b", kind: "price", ok: true, b: 3, critical: true });
  assert.equal(d.bonus, 11);
  step(d, "pitch", { ok: true });
  step(d, "client");
  assert.equal(d.phase, "close");
  step(d, "close", { ok: true });
  assert.equal(d.tier, 5);
  step(d, "defend", { ok: false, critical: true });
  assert.equal(d.tier, 3);
  assert.throws(() => step(d, "defend", {}));
});
test("Пример с. 347 и тайный срок", async () => {
  const { deal, step } = await import("./market.mjs");
  let d = { ...deal(), lead: "a", team: ["a"], demand: 4, supply: 10 };
  step(d, "open", { ok: false, critical: true });
  assert.equal(d.black, 1);
  step(d, "start");
  Object.assign(d, { black: 3, red: 4, known: ["Закалка"] });
  step(d, "pitch", { ok: true, critical: true, trait: "Закалка" });
  step(d, "client", { kind: "gift" });
  assert.equal(d.black, 4);
  assert.equal(d.phase, "secret");
  step(d, "last");
  assert.equal(d.phase, "close");
});
test("Воля, пример с. 345: обмен 6/7 на 7/6 и четыре раунда", async () => {
  const { deal, step, resolveCheck } = await import("./market.mjs");
  const d = { ...deal(), demand: 4, supply: 10, lead: "a", team: ["a"] };
  step(d, "open", resolveCheck(6, 7, 1, "swap"));
  assert.equal(d.limit, 4);
  assert.equal(resolveCheck(3, 3, 2, "reduce").critical, false);
  assert.equal(resolveCheck(8, 3, 0, "raise").critical, true);
});
test("Ровно одно окно и одна уловка на помощника, без повторного подарка", async () => {
  const { deal, step } = await import("./market.mjs");
  for (const kind of ["help", "intel", "partner", "sabotage", "price"]) {
    let d = {
      ...deal(),
      phase: "break",
      limit: 4,
      round: 1,
      lead: "a",
      team: ["a", "b"],
    };
    const action = {
      who: "b",
      kind,
      trait: "Слабость",
      ok: true,
      b: 8,
      skill: 16,
    };
    step(d, "trick", action);
    assert.equal(d.round, 2);
    assert.throws(() => step(d, "trick", action));
    if (kind === "help") assert.deepEqual(d.support, [16]);
    if (kind === "intel") assert.deepEqual(d.known, ["Слабость"]);
    if (kind === "partner") assert.deepEqual(d.helpers, ["b"]);
    if (kind === "sabotage") assert.equal(d.rivals, false);
    if (kind === "price") assert.equal(d.bonus, 8);
    step(d, "pitch", { ok: false });
    step(d, "client", { kind: "gift" });
    assert.throws(() => step(d, "trick", action));
    step(d, "skip");
    step(d, "pitch", { ok: false });
    assert.throws(() => step(d, "client", { kind: "gift" }));
  }
});
test("Игра на черте, уход, защита от разведки и отказ", async () => {
  const { step, deal, move } = await import("./market.mjs");
  const d = {
    ...deal(),
    phase: "pitch",
    x: null,
    y: null,
    round: 1,
    limit: 4,
    known: ["Закалка"],
  };
  step(d, "pitch", { kind: "block", ok: true });
  assert.throws(() => step(d, "client", { kind: "read", trait: "Слабость" }));
  step(d, "client");
  step(d, "skip");
  step(d, "pitch", { kind: "leave", ok: true, trait: "Закалка" });
  assert.equal(d.phase, "close");
  assert.equal(d.black, 3);
  step(d, "close", { ok: false });
  step(d, "reject");
  assert.equal(d.phase, "rejected");
  for (let i = 1; i < 7; i++)
    for (let j = i + 1; j <= 7; j++)
      for (let a = 0; a < 4; a++)
        for (let b = 0; b < 3; b++) {
          const [x, y] = move(i, j, a, b);
          assert.ok(x >= 1 && y <= 7 && x < y);
        }
});

test("Проверка предметом позволяет выбрать профессию", () => {
  let d = fresh();
  d.gear = [{ name: "Дрон" }];
  d.profs = [{ name: "Пилот", rank: 1 }];
  let h = render(d, 1, false);
  assert.ok(h.includes('data-cmd="use:0"') && h.includes("Пилот"));
});
