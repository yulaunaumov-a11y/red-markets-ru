import { deal } from "./market.mjs";
import { esc } from "./view.mjs";
const goods = [
  "Еда и вода",
  "Укрытие",
  "Сырьё",
  "Оружие",
  "Энергия",
  "Медицина",
  "Спекулятивные товары",
  "Транспорт",
  "Данные",
  "Людские ресурсы",
];
const services = [
  "Разведка",
  "Отвлечение",
  "Сбор",
  "Сопровождение",
  "Истребление",
  "Упокоение",
  "Диверсия",
  "Контрабанда",
  "Внедрение",
  "Ликвидация",
];
export function draft() {
  return {
    ...deal(),
    phase: "draft",
    goods: "",
    unit: "",
    qty: 1,
    buyer: "",
    site: "",
    market: "",
    obstacle: "",
    service: "",
    offers: {},
    adjust: 0,
  };
}
export const proceeds = (d) => (d.demand + d.supply + d.adjust) * d.qty;
export function convert(d) {
  if (
    ![d.goods, d.buyer, d.site].every((s) => s.trim()) ||
    !d.lead ||
    !d.team.includes(d.lead)
  )
    throw Error("Нужны товар, оптовик, объект и переговорщик");
  return {
    ...deal(),
    client: d.buyer,
    job: [d.service, d.goods, d.job].filter(Boolean).join(" · "),
    legs: d.legs,
    team: [...d.team],
    lead: d.lead,
    demand: d.demand,
    supply: d.supply,
    bonus: d.adjust,
    rivals: d.rivals,
    log: [...d.log, "Дело переведено в контракт. Теперь торг за всю работу."],
    notes: [
      `Объект: ${d.site}`,
      `Экономика: ${d.market}`,
      `Препятствие: ${d.obstacle}`,
      `Груз: ${d.qty} × ${d.unit || d.goods}`,
      d.notes,
    ].join("\n"),
    original: structuredClone(d),
  };
}
export function jobView(d, actors, name, gm) {
  const field = (k, l, num = false) =>
    `<label>${l}<input data-field="${k}" ${num ? 'type="number" min="0" max="9999"' : ""} value="${esc(d[k])}"></label>`;
  const btn = (k, l) =>
    `<button type="button" data-action="${k}">${l}</button>`;
  const roll = (k, l) => btn(k, `<span class="die"></span>${l}`);
  const crew = actors.filter((a) => d.team.includes(a.id));
  return `<header><small>ПОРТФЕЛЬ / ДЕЛО · 395–401</small><strong>${esc(name)}</strong>${btn("save", "Сохранить")}</header><section class="contract builder"><div class="rm-grid"><article><h3>01 / Что продаём?</h3>${field("goods", "Товар и тайник")}${roll("goods", "Товар · с. 380")}${field("market", "Анклав · почему здесь есть спрос?")}${field("buyer", "Оптовик → заказчик")}${field("site", "Объект · где находится товар?")}${field("obstacle", "Почему его ещё не забрали?")}${field("legs", "Этапы пути", true)}<h3>02 / Сбыт без переговоров</h3>${field("unit", "Единица товара · например, ящик")}${field("qty", "Доставлено единиц", true)}${field("adjust", "Надбавка к единице за уловки, Б", true)}${gm && !d.demand ? roll("equilibrium", "Цена за единицу") : ""}<p data-total></p></article><article><h3>03 / Кто идёт?</h3><select aria-label="Переговорщик" data-choice="lead"><option value="">Выберите переговорщика</option>${actors.map((a) => `<option value="${esc(a.id)}" ${d.lead === a.id ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select><div class="crew">${actors.map((a) => `<label><input type="checkbox" data-member="${esc(a.id)}" ${d.team.includes(a.id) ? "checked" : ""} ${a.id === d.lead ? "disabled" : ""}>${esc(a.name)}</label>`).join("") || "Создайте Taker в мире."}</div><details><summary>Предложения игроков · с. 398</summary>${roll("research", "Кто первый?")}${crew.map((a) => `<label>${esc(a.name)}<input data-offer="${esc(a.id)}" placeholder="Пусто = пропуск" value="${esc(d.offers[a.id] || "")}"></label>`).join("")}${roll("foresight", "Выбрать план")}<p>Перенесите победившую идею в нужное поле. Тайная проверка прогноза — у Рынка в чате.</p></details><h3>04 / Если договариваемся о работе</h3>${field("service", "Услуга")}${roll("service", "Услуга · с. 381")}${field("job", "Что считается выполнением?")}<label><input type="checkbox" data-flag="rivals" ${d.rivals ? "checked" : ""}> Есть конкуренты</label><label>Открытые заметки<textarea data-field="notes">${esc(d.notes)}</textarea></label><p>По книге дело продаётся без торгов. В контракте цена за единицу станет базой всей работы, без умножения на количество.</p>${btn("convert", "Перевести в контракт →")}<h3>Журнал</h3>${[
    ...d.log,
  ]
    .reverse()
    .map((x) => `<p>${esc(x)}</p>`)
    .join(
      "",
    )}</article></div></section><footer>Секретное осложнение держите вне общей анкеты.</footer>`;
}
export function updateTotal(root, d) {
  root.querySelector("[data-total]").textContent = d.demand
    ? `(${d.demand} + ${d.supply} + ${d.adjust}) × ${d.qty} = ${proceeds(d)} Б · выручка`
    : "Рынок бросает 2d10 за единицу.";
}
export async function plan(d, cmd, api) {
  if (cmd === "convert") {
    const next = convert(d);
    return (await api.confirmJob()) ? next : null;
  }
  if (cmd === "equilibrium") {
    if (!api.gm || d.demand) throw Error("Цену определяет Рынок один раз");
    [d.demand, d.supply] = await api.roll(null, "Равновесие");
  }
  if (["goods", "service"].includes(cmd)) {
    const n = await api.single(cmd === "goods" ? "Товар" : "Услуга");
    d[cmd] = (cmd === "goods" ? goods : services)[n - 1];
    d.log.push(`${n} · ${d[cmd]}`);
  }
  if (["research", "foresight"].includes(cmd)) {
    const first = cmd === "research",
      stat = first ? 12 : 11;
    let pool = api.actors.filter(
      (a) => d.team.includes(a.id) && (first || d.offers[a.id]?.trim()),
    );
    if (!pool.length) throw Error("Нужны участники и их предложения");
    let winner;
    for (let t = 0; t < 25; t++) {
      let best = -1,
        tied = [];
      for (const a of pool) {
        const b = await api.single(
          a.name + " · " + (first ? "Исследование" : "Предусмотрительность"),
        );
        const total = b + a.data.s[stat];
        d.log.push(`${a.name}: ${b} + ${a.data.s[stat]} = ${total}`);
        if (total > best) {
          tied = [];
          best = total;
        }
        if (total === best) tied.push(a);
      }
      if (tied.length === 1) {
        winner = tied[0];
        if (!first) await api.forecast(best);
        break;
      }
      pool = tied;
    }
    if (!winner) throw Error("Серия ничьих, повторите");
    d.log.push(
      first
        ? "Начинает " + winner.name
        : `${winner.name} предлагает: ${d.offers[winner.id]}`,
    );
    if (!first) d.offers = {};
  }
  return d;
}
