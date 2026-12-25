import test from "node:test";
import assert from "node:assert/strict";
import { fresh, kits } from "./rules.mjs";
import { render, kit, card } from "./view.mjs";
test("Инвентарь, экранирование и вкладки", () => {
  const d = fresh();
  d.name = "<img onerror=1>";
  for (let i = 0; i < kits.length; i++)
    assert.ok(kit(i).every((g) => g.price > 0));
  for (const wizard of [false, true])
    for (let i = 0; i < (wizard ? 7 : 5); i++) {
      const html = render(d, i, wizard);
      assert.ok(html.includes("Добытчик"));
      assert.ok(!html.includes("<img onerror"));
    }
  assert.ok(card("Удар", 3, 3, 5).includes("Критический провал"));
});
