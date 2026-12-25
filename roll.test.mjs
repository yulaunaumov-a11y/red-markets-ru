import test from "node:test";
import assert from "node:assert/strict";
import { check } from "./roll.mjs";
test("Чат: поправка к паре и вариант без навыка", async () => {
  let msg;
  const draw = async () => ({ dice: [{ total: 4 }, { total: 5 }] });
  await check("Стрельба", 2, {
    draw,
    post: (x) => (msg = x),
    options: async () => ({ mod: 0, mode: "normal" }),
  });
  assert.match(msg, /Успех/);
  await check("Сбор", 0, {
    draw,
    post: (x) => (msg = x),
    options: async () => ({ mod: 0, mode: "default" }),
    potential: 4,
  });
  assert.match(msg, /Успех/);
});
