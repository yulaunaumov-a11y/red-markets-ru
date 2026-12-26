import { outcome } from "./rules.mjs";
export function resolveCheck(b, r, rank, choice) {
  if (choice === "swap") [b, r] = [r, b];
  let result = outcome(b, r, rank);
  if (choice === "raise" && result === "Успех") result = "Критический успех";
  if (choice === "reduce" && result === "Критический провал") result = "Провал";
  return {
    ok: result.toLowerCase().includes("успех"),
    critical: result.startsWith("Критический"),
    b,
    r,
    rank,
    result,
  };
}
export const tiers = [
  "По дружбе · −Реп",
  "Рынок покупателя",
  "По стоимости",
  "Оплата труда",
  "Доплата за риск",
  "Наценка 100%",
  "Расходы",
];
export const actions = {
  talk: "Убеждение",
  lie: "Обман",
  read: "Эмпатия",
  block: "Запугивание: пресечь",
  leave: "Запугивание: уйти",
};
export const tricks = {
  intel: "Сбор сведений",
  help: "Поддержка +2",
  partner: "Соучастник",
  sabotage: "Помеха конкурентам",
  price: "Манипуляция ценой",
};
export const clientMoves = {
  press: "Доводы +1",
  read: "Эмпатия",
  trait: "Игра на черте +2",
  gift: "Подарок +2",
  rep: "−Реп +2",
};
export function deal() {
  return {
    phase: "setup",
    client: "",
    job: "",
    notes: "",
    lead: "",
    team: [],
    demand: 0,
    supply: 0,
    legs: 1,
    labor: 0,
    risk: 0,
    upkeep: 0,
    bonus: 0,
    black: 2,
    red: 7,
    round: 0,
    limit: 0,
    first: "pitch",
    prepared: [],
    willSpent: {},
    used: [],
    known: [],
    seen: [],
    spent: [],
    helpers: [],
    support: [],
    rivals: true,
    low: false,
    bust: false,
    blocked: false,
    log: [],
    tier: 0,
  };
}
export function prices(d) {
  const b = d.demand + d.supply + d.bonus,
    t = b + d.labor,
    r = t + d.risk;
  return [d.demand, d.demand, b, t, r, r + b, r + b + d.upkeep];
}
export function move(b, r, x, y) {
  while (r - b > 1 && (x || y)) {
    if (r - b === 2 && x && y) {
      if (x === y) return [b, r];
      if (x > y) {
        b++;
        x--;
      } else {
        r--;
        y--;
      }
      break;
    }
    if (x) {
      b++;
      x--;
    }
    if (y) {
      r--;
      y--;
    }
  }
  if (r - b === 1) {
    b = Math.max(1, Math.min(6, b + x - y));
    r = b + 1;
  }
  return [b, r];
}
function need(valid, msg = "Сейчас другой этап") {
  if (!valid) throw Error(msg);
}
function begin(d) {
  d.round++;
  d.phase = d.first;
  d.x = d.y = null;
}
function resolve(d) {
  const before = `${d.black}/${d.red}`;
  [d.black, d.red] = move(d.black, d.red, d.x, d.y);
  d.log.push(
    `Раунд ${d.round}: ${before} → ${d.black}/${d.red} · влияние ${d.x}:${d.y}`,
  );
  d.phase = d.limit ? (d.round >= d.limit ? "close" : "break") : "secret";
}
export function step(d, cmd, a = {}) {
  const { ok, critical, kind, who, trait } = a;
  if (cmd === "prep") {
    need(
      d.phase === "setup" && d.team.includes(who) && !d.prepared.includes(who),
      "Одна подготовка на участника",
    );
    d.prepared.push(who);
    return;
  }
  if (cmd === "open") {
    need(
      d.phase === "setup" &&
        d.lead &&
        d.team.includes(d.lead) &&
        d.demand &&
        d.supply,
      "Нужны переговорщик и цена",
    );
    d.black = Math.max(1, (d.low ? 1 : 2) + (critical ? (ok ? 1 : -1) : 0));
    d.limit = ok ? Math.min(5, Math.ceil((a.b + a.rank) / 2)) : 0;
    d.phase = "order";
    return;
  }
  if (cmd === "start") {
    need(d.phase === "order");
    begin(d);
    return;
  }
  if (d.phase === "secret") {
    need(["last", "more"].includes(cmd));
    d.phase = cmd === "last" ? "close" : "break";
    return;
  }
  if (d.phase === "break") {
    need(["skip", "trick"].includes(cmd));
    if (cmd === "trick") {
      need(
        d.team.includes(who) && who !== d.lead && !d.used.includes(who),
        "Нужен свободный напарник",
      );
      need(Object.hasOwn(tricks, kind));
      d.used.push(who);
      if (kind === "partner") d.helpers.push(who);
      else if (ok) {
        if (kind === "price") d.bonus += critical ? 11 : a.b;
        if (kind === "help") d.support.push(a.skill);
        if (kind === "intel" && trait && !d.known.includes(trait))
          d.known.push(trait);
        if (kind === "sabotage") d.rivals = false;
      }
    }
    begin(d);
    return;
  }
  if (cmd === "pitch" || cmd === "client") {
    need(d.phase === cmd);
    const pc = cmd === "pitch";
    if (pc) {
      const act = kind || "talk";
      need(Object.hasOwn(actions, act));
      if (trait) {
        need(
          (d.known.includes(trait) || trait === "+Реп") &&
            !d.spent.includes(trait),
          "Черта недоступна",
        );
        if (act === "read") {
          if (ok && !d.known.includes(trait)) d.known.push(trait);
        } else d.spent.push(trait);
      }
      if (act === "read" && ok && a.reveal && !d.known.includes(a.reveal))
        d.known.push(a.reveal);
      if (act === "block") {
        if (ok) d.blocked = true;
        else if (a.reveal && !d.seen.includes(a.reveal)) d.seen.push(a.reveal);
      }
      d.x =
        Number(!!trait && act !== "read") +
        Number(!!ok && ["talk", "lie"].includes(act)) * (critical ? 2 : 1);
      if (act === "leave" && ok) {
        if (d.x) [d.black, d.red] = move(d.black, d.red, d.x, 0);
        d.phase = "close";
        return;
      }
    } else {
      const act = kind || "press";
      need(Object.hasOwn(clientMoves, act));
      if (["read", "trait"].includes(act))
        need(!d.blocked, "Действует Запугивание");
      if (act === "read") {
        need(trait && !d.seen.includes(trait), "Выберите неизвестную черту");
        d.seen.push(trait);
      }
      if (act === "trait") need(d.seen.includes(trait), "Черта не разведана");
      if (["trait", "gift", "rep"].includes(act)) {
        const key = act === "trait" ? "pc:" + trait : act;
        need(!d.spent.includes(key), "Уже использовано");
        d.spent.push(key);
      }
      d.y =
        act === "read" ? 0 : act === "press" || (act === "trait" && ok) ? 1 : 2;
    }
    if (d.x !== null && d.y !== null) resolve(d);
    else d.phase = pc ? "client" : "pitch";
    return;
  }
  if (cmd === "close") {
    need(d.phase === "close");
    d.tier = ok && !(d.bust && d.red - d.black > 1) ? d.red : d.black;
    d.phase = "offer";
    return;
  }
  if (cmd === "reject") {
    need(["offer", "decision"].includes(d.phase));
    d.phase = "rejected";
    return;
  }
  if (cmd === "defend") {
    need(d.phase === "offer" && d.rivals);
    if (!ok) d.tier = Math.max(1, d.tier - (critical ? 2 : 1));
    d.phase = ok ? "done" : "decision";
    return;
  }
  if (cmd === "accept") {
    need(d.phase === "decision" || (d.phase === "offer" && !d.rivals));
    d.phase = "done";
    return;
  }
  throw Error("Недоступное действие");
}
