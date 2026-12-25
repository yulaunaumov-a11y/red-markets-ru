import test from "node:test";
import assert from "node:assert/strict";
import * as rm from "./rules.mjs";
test("Прибыль: все пары, дубли до поправок, равенство проигрывает", () => {
  for (let b = 1; b <= 10; b++)
    for (let r = 1; r <= 10; r++)
      for (const m of [-2, 0, 2])
        assert.equal(
          rm.outcome(b, r, m),
          b === r
            ? b % 2
              ? "Критический провал"
              : "Критический успех"
            : b + m > r
              ? "Успех"
              : "Провал",
        );
  assert.throws(() => rm.outcome(0, 8, 2));
});
