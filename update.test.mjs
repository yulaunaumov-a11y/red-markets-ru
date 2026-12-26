import test from "node:test";
import assert from "node:assert/strict";
import { fresh, errors } from "./rules.mjs";
import { render } from "./view.mjs";
test("Бланк 183: аватар, потенциалы и 21 бросок на первой странице", () => {
  let h = render(fresh(), 0, false);
  assert.ok(h.includes('data-cmd="portrait"'));
  assert.equal(h.match(/data-cmd="roll:s:/g)?.length, 21);
  assert.ok(!h.includes('data-k="contacts"'));
});
test("Второй лист: тело 20+5×10, угрозы, связи и вещи", () => {
  let h = render(fresh(), 1, false);
  assert.equal(h.match(/data-cmd="hit:/g)?.length, 70);
  assert.ok(
    h.includes('data-k="contacts"') &&
      h.includes("catalog") &&
      h.includes("human.0"),
  );
});
import { readFileSync } from "node:fs";
test("Четыре системных пакета и предметы", () => {
  let m = JSON.parse(readFileSync(new URL("./system.json", import.meta.url)));
  assert.deepEqual(
    m.packs?.map((x) => x.name),
    ["gear", "vehicles", "takers", "qualities"],
  );
  assert.ok(m.documentTypes.Item.quality);
});

import { mark, track } from "./folio.mjs";
test("Ранения прежней версии и отметка на корпусе", () => {
  const d = fresh();
  d.wounds[4] = [2, 1];
  assert.deepEqual(track(d, 4).slice(0, 4), [2, 1, 1, 0]);
  for (const pair of [
    [3, 1],
    [2, 2],
    [2, 1],
  ]) {
    mark(d, 4, 19);
    assert.deepEqual(d.wounds[4], pair);
  }
});
