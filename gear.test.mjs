import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "./gear.mjs";
import { render } from "./view.mjs";
import { fresh } from "./rules.mjs";
test("Меню улучшений и заряды", () => {
  const d = fresh();
  d.gear = [catalog.find((x) => x.name === "Пистолет")];
  assert.ok(render(d, 5, true).includes("Глушитель"));
  assert.equal(catalog.find((x) => x.name === "Блокатор запаха").q, 10);
});
