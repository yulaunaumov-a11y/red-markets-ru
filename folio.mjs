import { skills, potentials, spots } from "./rules.mjs";
export const zones = [
  "1–2 • Правая нога",
  "3–4 • Левая нога",
  "5 • Правая рука",
  "6 • Левая рука",
  "7–9 • Корпус",
  "10 • Голова",
];
export function track(d, z) {
  const [stun, kill] = d.wounds[z];
  return (
    d.marks?.[z] ??
    Array.from({ length: z === 4 ? 20 : 10 }, (_, i) =>
      i < kill ? 2 : i < kill + stun ? 1 : 0,
    )
  );
}
export function mark(d, z, i) {
  const cells = track(d, z);
  cells[i] = (cells[i] + 1) % 3;
  d.marks ??= {};
  d.marks[z] = cells;
  d.wounds[z] = [1, 2].map((n) => cells.filter((x) => x === n).length);
}
export function bodyMap(d) {
  return `<div class="anatomy"><svg viewBox="0 0 360 425" aria-hidden="true"><path fill="#d5ddc1" stroke="#51664c" stroke-width="2" d="M152 9h56l6 49-13 18v12l86 22 17 130-40 8-29-110 8 103-8 168h-46l-9-147-9 147h-46l-8-168 8-103-29 110-40-8 17-130 86-22V76l-13-18z"/></svg>${zones
    .map(
      (label, z) =>
        `<div class="zone zone${z}"><strong>${label}</strong><div>${track(d, z)
          .map(
            (v, i) =>
              `<button type="button" data-cmd="hit:${z}:${i}" title="${label} · ${i + 1}" class="wound w${v}">${["", "/", "×"][v]}</button>`,
          )
          .join(
            "",
          )}</div><button type="button" class="alt ${d.alt?.[z] ? "on" : ""}" data-cmd="alt:${z}" aria-pressed="${!!d.alt?.[z]}">АЛЬТ</button></div>`,
    )
    .join(
      "",
    )}</div><p>Клик: пусто → / оглушающий → × смертельный → пусто. АЛЬТ — отдельная отметка зоны.</p>`;
}
export function front(d, { text, num, btn, esc, select }) {
  const group = (j) =>
    `<div class="potential"><div title="${potentials[j]}">${btn(potentials[j].split(" ")[0], "potential:" + j)}${num("p." + j, "", 5, 1)}${j === 0 ? `<small>Груз: ${d.p[0]}</small>` : ""}</div><div>${skills.map(([a, name, help], i) => (a === j ? `<div class="stat" title="${help}">${btn(name, "roll:s:" + i)}${num("s." + i, "", 5)}</div>${d.specs.map((sp, k) => (sp.base === i ? `<div class="stat sub">${btn("↳ " + esc(sp.name), "roll:specs:" + k)}${num("specs." + k + ".rank", "", 5, 1)}</div>` : "")).join("")}` : "")).join("")}${j === 3 ? d.profs.map((pr, k) => `<div class="stat">${btn("Проф. " + esc(pr.name), "roll:profs:" + k)}${num("profs." + k + ".rank", "", 5, 1)}</div>`).join("") : ""}${j === 5 ? "Воля · запас удачи" : ""}</div></div>`;
  return `<div class="paper"><div class="identity"><button type="button" data-cmd="portrait" title="Выбрать портрет">${d.avatar ? `<img src="${esc(d.avatar)}" alt="Портрет">` : "＋ ФОТО"}</button><div>${text("name", "Добытчик")}${text("team", "Команда")}${text("weak", "Слабость")}${text("soft", "Привязанность")}<label>Закалка <strong>${esc(spots[d.spot]?.[0] ?? "Не выбрана")}</strong></label></div></div><div class="kin"><h3>Иждивенцы ${btn("+", "add:deps")}</h3>${d.deps.map((_, i) => `<div class="stat">${text("deps." + i, "")}${select("relations." + i, "", ["В порядке", "Нужда", "Напряжение", "Разрыв"])}${btn("×", "del:deps:" + i)}</div>`).join("")}</div>${[
    [0, 1, 2],
    [3, 4, 5],
  ]
    .map(
      (rows) =>
        `<div class="ledger"><h3>Потенциал　/　Навыки</h3>${rows.map(group).join("")}</div>`,
    )
    .join(
      "",
    )}</div><p>Кубик у потенциала — Подъём, без навыка (с. 177). Развитие: потенциал — 10 Б, навык — цена нового ранга.</p>`;
}
