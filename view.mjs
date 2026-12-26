import { front, bodyMap, zones } from "./folio.mjs";
import {
  spots,
  skills,
  potentials,
  kits,
  stats,
  errors,
  outcome,
} from "./rules.mjs";
import { extras } from "./upgrades.mjs";
import { catalog } from "./gear.mjs";
export const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const kit = (i) =>
  kits[i][2].split("|").map((n) => ({ ...catalog.find((g) => g.name === n) }));
export const btn = (label, action, on = false) =>
  `<button type="button" data-cmd="${action}" class="${on ? "on" : ""}">${/^(roll:|use:|potential:|initiative|random)/.test(action) ? '<span aria-hidden="true" class="die">⚄</span> ' : ""}${label}</button>`;
const grid = (s) => `<div class="rm-grid">${s}</div>`,
  row = (s) => `<div class="rm-row">${s}</div>`;
const threats = ["Отчуждение", "Стресс", "Травма"];
export function card(label, b, r, mod, hard = false, attack = false) {
  let result = outcome(b, r, mod);
  if (hard && result === "Успех")
    result = "Недостаточно: нужен критический успех";
  return `<div class="rm-card"><small>RED MARKETS / ${esc(label)}</small><div><b>${b}</b> ${b === r ? "дубль" : `${mod < 0 ? "−" : "+"} ${Math.abs(mod)} = ${b + mod} против`} <b>${r}</b></div><strong>${result}</strong>${attack && ["Успех", "Критический успех"].includes(result) ? `<p>Зона попадания: <strong>${zones[[0, 0, 1, 1, 2, 3, 4, 4, 4, 5][r - 1]].split(" • ")[1]}</strong> · красный ${r}</p>` : ""}</div>`;
}
export function render(d, page, w) {
  const t = stats(d),
    tabs = w
      ? [
          "Личность",
          "Закалка",
          "Потенциал",
          "Навыки",
          "Близкие",
          "Снаряжение",
          "Итог",
        ]
      : ["01 · Добытчик", "02 · Состояние и вещи", "03 · Бюджет"];
  const get = (k) => k.split(".").reduce((a, b) => a?.[b], d);
  const text = (k, l, big = false) =>
    `<label>${l}${big ? `<textarea data-k="${k}">${esc(get(k))}</textarea>` : `<input type="text" data-k="${k}" value="${esc(get(k))}">`}</label>`;
  const num = (k, l, max = 9999, min = 0) =>
    `<label class="rm-num">${l} <input type="number" min="${min}" max="${max}" data-k="${k}" value="${Number(get(k) ?? 0)}"></label>`;
  const select = (k, l, options) =>
    `<label>${l}<select data-k="${k}">${options.map((v, i) => `<option value="${i}" ${i === (get(k) ?? 0) ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
  const title = (s) => `<h3>${s}</h3>`;
  const bio = () =>
    grid(
      text("name", "Позывной Добытчика") +
        select("campaign", "Формат", ["Разовая игра", "Кампания"]) +
        text("weak", "Слабость · чем тебе вредят собственные привычки?", true) +
        text("soft", "Привязанность · ради чего нарушишь уговор?", true),
    ) + text("story", "До Краха / что заставило выйти за стену?", true);
  const home = () =>
    grid(text("team", "Команда") + text("enclave", "Анклав")) +
    (d.campaign
      ? text("plan", "Ради чего уйти на покой?") +
        text(
          "milestones",
          `Вехи · обычно ${d.spot === 1 ? 2 : 3} по 20 баунти${d.spot === 0 ? " + документы при переселении" : ""} (с. 216)`,
          true,
        )
      : "");
  const spot = (i) =>
    `<article>${w ? btn(`${i + 1} · ${spots[i][0]}`, "spot:" + i, d.spot === i) : title(spots[i][0])}<p class="plus">+ ${spots[i][1]}</p><p class="minus">− ${spots[i][2]}</p></article>`;
  const people = () =>
    title(`Иждивенцы · CHA ${d.p[4]} / с. 205`) +
    `<p>${d.spot === 5 ? "Куратор выбирает только Добытчиков. " : ""}Кого содержишь и какие у вас отношения?</p>` +
    d.deps
      .map((_, i) =>
        row(
          text("deps." + i, `Имя и роль ${i + 1}`) +
            select("relations." + i, "Отношения", [
              "В порядке",
              "Нужда",
              "Напряжение",
              "Разрыв",
            ]) +
            (!w || d.deps.length > d.p[4] ? btn("×", "del:deps:" + i) : ""),
        ),
      )
      .join("") +
    (!w ? btn("+ Иждивенец", "add:deps") : "") +
    text("contacts", "Связи · профессия, услуги, долги", true);
  const pots = () =>
    grid(
      potentials
        .map((x, i) => `<article>${num("p." + i, x, w ? 3 : 5, 1)}</article>`)
        .join(""),
    );
  const ranks = () =>
    grid(
      potentials
        .slice(0, 5)
        .map(
          (p, j) =>
            `<article><strong>${p} / ${d.p[j]}</strong>${skills.map(([a, n, tip], i) => (a === j ? row(`<span>${n}<small>${tip}</small></span>` + num("s." + i, "", 5) + (!w ? btn("Бросок", "roll:s:" + i) : "")) : "")).join("")}</article>`,
        )
        .join(""),
    ) + extensions();
  const extensions = () =>
    title("Профессии и специализации · с. 199, 203") +
    "<p>Профессия ограничена INT, ранг стоит номер профессии. Специализация открывает особый инструмент; ранг не выше навыка, не складывается с ним.</p>" +
    ["profs", "specs"]
      .map(
        (k) =>
          d[k]
            .map((x, i) => {
              const a = k + "." + i + ".";
              return row(
                (k === "specs"
                  ? select(
                      a + "base",
                      "Основа",
                      skills.map((z) => z[1]),
                    )
                  : "") +
                  text(
                    a + "name",
                    k === "profs" ? `Профессия ×${i + 1}` : "Специализация",
                  ) +
                  num(a + "rank", "Ранг", 5, 1) +
                  (!w ? btn("Бросок", `roll:${k}:${i}`) : "") +
                  btn("×", `del:${k}:${i}`),
              );
            })
            .join("") +
          btn(k === "profs" ? "+ Профессия" : "+ Специализация", "add:" + k),
      )
      .join("");
  const gear = () =>
    title(
      `Рюкзак · груз ${d.p[0]}  /  Пайки · ${d.rations}  /  Содержание · ${t.upkeep} Б`,
    ) +
    (w
      ? `<p>Рюкзак и пайки бесплатны на старте. Покупка по цене содержания, улучшение обычно 1 Б. Комплект добавляет вещи, улучшения выберите отдельно по страницам предметов.</p><details><summary>10 комплектов · с. 213</summary>${grid(kits.map(([n, tip, list], i) => `<article>${btn("+ " + n + " · " + kit(i).reduce((s, g) => s + g.price, 0) + " Б", "kit:" + i)}<p>${tip}</p>${list.split("|").join(", ")}</article>`).join(""))}</details>`
      : "") +
    "<p>Для полной карточки перетащите предмет из компендия на лист.</p>" +
    row(
      `<select aria-label="Каталог" class="catalog">${catalog.map((g, i) => `<option value="${i}">${g.name} · ${g.price} Б — ${g.note}</option>`).join("")}</select>` +
        btn("+ Взять", "buy") +
        btn("+ Своя вещь", "add:gear"),
    ) +
    grid(
      d.gear
        .map((g, i) => {
          const a = "gear." + i + ".";
          const menu =
            extras[catalog.findIndex((v) => v.name === g.name)] ?? [];
          const choices = menu.length
            ? `<details><summary>Выбор улучшений</summary>${menu.map((n, j) => btn("+ " + n, `mod:${i}:${j}`)).join(" ")}</details>`
            : "";
          const use = w
            ? ""
            : row(
                `<select aria-label="Навык для предмета" data-use="${i}"><option value="">Выберите навык</option>${[...skills.map((s) => s[1]), ...d.profs.map((p) => "Проф. " + p.name), ...d.specs.map((p) => "Спец. " + p.name)].map((s, k) => `<option value="${k}">${esc(s)}</option>`).join("")}</select>` +
                  btn("Бросок", "use:" + i),
              );
          const ix = catalog.findIndex((v) => v.name === g.name);
          const img =
            g.img ||
            (ix >= 0
              ? "systems/red-markets-ru/art/gear-" + (ix + 1) + ".webp"
              : "");
          return `<article>${img ? `<img class="thumb" src="${esc(img)}" alt="">` : ""}${row(text(a + "name", "Предмет " + (g.page ? "· с. " + esc(g.page) : "")) + btn("×", "del:gear:" + i))}${row(num(a + "q", "Заряды") + num(a + "upkeep", "Содержание"))}${use}${text(a + "note", "Эффект и свойства", !!g.info)}${g.info ? `<details><summary>Описание, свойства и улучшения</summary><p>${esc(g.info)}</p></details>` : ""}${choices}${text(a + "mods", "Улучшения через запятую")}${w ? row(num(a + "price", "Цена") + num(a + "extra", "За улучшения")) : ""}</article>`;
        })
        .join(""),
    );
  const condition = () =>
    title("Зоны попаданий · с. 280–283") +
    bodyMap(d) +
    title("Человечность · с. 310–315") +
    btn("Самоконтроль", "roll:s:7") +
    threats
      .map((n, i) =>
        row(
          num("human." + i, n, 15) +
            `<progress max="15" value="${+d.human[i]}"></progress><b>${["Норма", "Трещина", "Надлом", "Срыв"][Math.floor(d.human[i] / 5)]}</b>`,
        ),
      )
      .join("") +
    text("notes", "Последствия, броня, альтернативные зоны", true);
  const money = () =>
    title(
      `Порог безубыточности · ${t.threshold} Б  /  Бюджет ${t.planned} Б · Остаток ${d.income - t.planned} Б`,
    ) +
    `<p>Порог = выживание + аренда + иждивенцы (${d.deps.length * (d.spot === 1 ? 2 : 1)} Б). Содержание (${t.upkeep} Б) входит только в бюджет и ступень «Расходы».</p>` +
    grid(
      [
        "Выживание",
        "Аренда",
        "Покупки",
        "Здоровье",
        "Человечность",
        "Проф. рост",
        "Услуги",
        "Сбережения",
      ]
        .map((n, i) => num("costs." + i, n))
        .join("") +
        num("income", "Ожидаемый доход") +
        num("bank", "Банк баунти"),
    ) +
    select("campaign", "Формат", ["Разовая игра", "Кампания"]) +
    home();
  const body = w
    ? [
        bio,
        () =>
          row(
            btn("Бросить d10", "random") +
              text("detail", "Вера / покровитель / подробности") +
              ([4, 7].includes(d.spot)
                ? select("crack", "Трещина", threats)
                : ""),
          ) + grid(spots.map((_, i) => spot(i)).join("")),
        () =>
          "<p>По 1 бесплатно, ещё 5 распределите. На старте не выше 3. Потенциал ограничивает навык, но не прибавляется к броску.</p>" +
          pots(),
        () =>
          "<p>1 очко за ранг. Верхняя граница — соответствующий потенциал.</p>" +
          ranks(),
        people,
        gear,
        () =>
          home() +
          title("Перед выходом") +
          `<div class="minus">${
            errors(d)
              .map((x) => `<p>${esc(x)}</p>`)
              .join("") || "Анкета готова."
          }</div>`,
      ]
    : [
        () =>
          front(d, { text, num, btn, esc, select }) +
          "<details><summary>Профессии и специализации</summary>" +
          extensions() +
          "</details><details><summary>Досье и закалка</summary>" +
          text("story", "До Краха", true) +
          select(
            "spot",
            "Закалка",
            spots.map((x) => x[0]),
          ) +
          (spots[d.spot] ? spot(d.spot) : "") +
          text("detail", "Подробности закалки") +
          "</details>",
        () =>
          grid(
            "<div>" +
              condition() +
              "</div><div>" +
              text("contacts", "Связи · профессия, услуги, долги", true) +
              num("rations", "Пайки", 10) +
              gear() +
              "</div>",
          ),
        () => '<div class="budget">' + money() + "</div>",
      ];
  return `<header><small>RED MARKETS   /   ${w ? "Добытчик · СОЗДАНИЕ 0" + (page + 1) : "ЛИЧНОЕ ДЕЛО"}</small><strong>${esc(d.name) || "Добытчик"}</strong>${w ? btn("Отмена", "cancel") : btn("＋ Создать", "wizard") + btn("Проверка", "roll:free")}${w ? "" : btn("Инициатива", "initiative")}</header><nav>${tabs.map((x, i) => btn(x, "tab:" + i, i === page)).join("")}</nav><aside>${w ? `Осталось  /  потенциал ${t.potential}  ·  навыки ${t.skills}  ·  баунти ${t.cash}` : row(num("will", "Воля / " + d.p[5], d.p[5]) + num("refresh", "Пополнения / " + t.refresh, t.refresh))}</aside><section>${body[page]()}</section><footer>${w ? (page ? btn("← Назад", "tab:" + (page - 1)) : "") + btn(page === 6 ? "Создать Добытчика" : "Далее →", page === 6 ? "finish" : "tab:" + (page + 1), true) : "<small>Бланк / с. 183 · правки сохраняйте перед закрытием</small>" + btn("Сохранить", "save", true)}</footer>`;
}
