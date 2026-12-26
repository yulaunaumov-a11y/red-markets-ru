import {
  resolveCheck,
  deal,
  prices,
  step,
  tiers,
  actions,
  tricks,
  clientMoves,
} from "./market.mjs";
import { skills, stats, fresh } from "./rules.mjs";
import { esc, card } from "./view.mjs";
const traits = ["Слабость", "Привязанность", "Закалка"],
  skillList = Object.fromEntries(skills.map((s, i) => [i, s[1]])),
  cha = Object.fromEntries(Object.entries(skillList).slice(15)),
  stages = {
    setup: "Подготовка",
    order: "Первое слово",
    pitch: "Ход переговорщика",
    client: "Ход заказчика",
    break: "Окно уловки",
    secret: "Решение Рынка",
    close: "Закрытие",
    offer: "Предложение",
    decision: "Цена конкурентов",
    done: "Согласовано",
    rejected: "Отказ",
  };
const button = (id, label) =>
  `<button type="button" data-action="${id}">${label.replace("⚄", '<span class="die" aria-hidden="true">⚄</span>')}</button>`;
const pairs = (arr) => Object.fromEntries(arr.map((x) => [x, x]));
const pick = (key, title, list, value) =>
  `<label>${title}<select data-choice="${key}">${Object.entries(list)
    .map(
      ([id, name]) =>
        `<option value="${esc(id)}" ${String(value) === id ? "selected" : ""}>${esc(name)}</option>`,
    )
    .join("")}</select></label>`;
const flag = (k, label, v) =>
  `<label><input type="checkbox" data-flag="${k}" ${v ? "checked" : ""}> ${label}</label>`;
function sheet(d, actors, name, gm) {
  const values = prices(d),
    crew = actors.filter((a) => d.team.includes(a.id));
  const who = (list, key = "who", v) =>
    pick(
      key,
      "Добытчик",
      Object.fromEntries(list.map((a) => [a.id, a.name])),
      v,
    );
  const field = (k, label, num = false) =>
    `<label>${label}<input data-field="${k}" ${num ? 'type="number" min="0" max="9999"' : ""} value="${esc(d[k])}"></label>`;
  const rollskill = pick("skill", "Навык", skillList, 15),
    speaker = who(
      crew.filter((a) => a.id === d.lead || d.helpers.includes(a.id)),
      "speaker",
      d.lead,
    );
  const reveal = pick("reveal", "Какую черту раскрываем?", pairs(traits));
  let controls = "";
  switch (d.phase) {
    case "setup":
      controls =
        field("client", "Заказчик") +
        field("job", "Требования") +
        pick(
          "lead",
          "Переговорщик · Actors",
          {
            "": "Выберите персонажа",
            ...Object.fromEntries(actors.map((a) => [a.id, a.name])),
          },
          d.lead,
        ) +
        `<div class="crew">${actors.map((a) => `<label><input type="checkbox" data-member="${esc(a.id)}" ${d.team.includes(a.id) ? "checked" : ""} ${a.id === d.lead ? "disabled" : ""}> ${esc(a.name)} · ${stats(a.data).threshold} Б</label>`).join("") || "Сначала создайте Taker в мире."}</div>` +
        field("legs", "Этапы пути", true) +
        (d.demand
          ? ""
          : gm
            ? button("price", "⚄ Спрос и предложение")
            : "Цену определяет Рынок.") +
        flag("low", "Старт по дружбе", d.low) +
        flag("bust", "Спад: при зазоре нижняя цена", d.bust) +
        flag("rivals", "Есть конкуренты", d.rivals) +
        `<details><summary>Подготовка · по одной на каждого</summary>${who(crew.filter((a) => !d.prepared.includes(a.id)))}${pick("goal", "Узнать", pairs(["Доступные заказы", "Требования", "Цена", "Конкуренты"]))}${rollskill}${button("prep", "⚄ Навести справки")}</details>` +
        button("open", "⚄ Открыть · Лидерство");
      break;
    case "order":
      controls =
        `<p>Порядок выбирает ${d.limit ? "переговорщик" : "Рынок"}. ${d.limit ? "" : "Срок отправлен ведущему в чат."}</p>` +
        pick("first", "Первым говорит", {
          pitch: "Переговорщик",
          client: "Заказчик",
        }) +
        button("start", "Начать раунд");
      break;
    case "pitch":
      controls =
        speaker +
        pick("kind", "Приём", actions) +
        pick("trait", "Сыграть черту", {
          "": "Без черты",
          ...pairs([...d.known, "+Реп"].filter((t) => !d.spent.includes(t))),
        }) +
        reveal +
        button("pitch", "⚄ Сделать ход") +
        "<p>Эмпатия раскрывает черту вместо влияния. Пресечение блокирует разведку и игру на чертах; провал выдаёт вашу черту. Угроза уйти при успехе сразу завершает торг.</p>";
      break;
    case "client":
      if (!gm) {
        controls = "Ждём хода заказчика. За него играет Рынок.";
        break;
      }
      controls =
        pick(
          "kind",
          "Приём",
          Object.fromEntries(
            Object.entries(clientMoves).filter(
              ([k]) =>
                !d.spent.includes(k) &&
                !(d.blocked && ["read", "trait"].includes(k)),
            ),
          ),
        ) +
        pick("trait", "Черта переговорщика", pairs(traits)) +
        speaker +
        button("client", "Ход заказчика · ⚄ Обман при защите") +
        "<p>Заказчик автоматически преуспевает. Эмпатия тратит ход. Против черты автоматически проверяется Обман. Подарок и −Реп нельзя отбить.</p>";
      break;
    case "break":
      controls =
        who(crew.filter((a) => a.id !== d.lead && !d.used.includes(a.id))) +
        pick("kind", "Цель", tricks) +
        rollskill +
        pick("help", "Какой навык поддержать?", cha, 16) +
        reveal +
        button("trick", "⚄ Уловка") +
        button("skip", "Без уловки") +
        "<p>Одна уловка на перерыв и на напарника. Здесь бросают решающую проверку. Соучастник вместо броска присоединяется к беседе.</p>";
      break;
    case "secret":
      controls = gm
        ? button("more", "Ещё раунд") + button("last", "Закрыть торг")
        : "Рынок сверяет тайный срок.";
      break;
    case "close":
      controls = button("close", "⚄ Закрыть · Лидерство");
      break;
    case "offer":
    case "decision":
      controls =
        (d.phase === "offer" && d.rivals
          ? who(crew, "who", d.lead) +
            pick("skill", "Защита цены", cha, 16) +
            button("defend", "⚄ Отбиться от конкурентов")
          : button("accept", "Принять")) + button("reject", "Отказаться");
      break;
    default:
      controls =
        d.phase === "done"
          ? "Выручка команды после исполнения, до вычета расходов."
          : "Контракт не принят.";
  }
  return `<header><small>RED MARKETS / КОНТРАКТ · 322–344</small><strong>${esc(name)}</strong>${button("save", "Сохранить")}</header><section class="contract"><div class="track">${tiers.map((t, i) => `<div class="${d.tier === i + 1 ? "agreed" : ""}"><b>${d.tier ? (d.tier === i + 1 ? "✓" : "") : d.red === i + 1 ? "🔴" : d.black === i + 1 ? "⚫" : ""}</b>${t}<strong>${d.demand ? values[i] + " Б" : "—"}</strong></div>`).join("")}</div><p>Спрос ${d.demand} + предложение ${d.supply} + поправка ${d.bonus} · труд ${d.labor} · риск ${d.risk} · содержание ${d.upkeep}</p><details><summary>Как посчитана цена · с. 229, 329–330</summary>${(d.lines || []).map((line) => `<p>${esc(line)}</p>`).join("")}<p>Минимум на жизнь = выживание + жильё + иждивенцы. Риск: ${d.team.length} × ${d.legs} = ${d.risk} Б.</p><p>База ${values[2]} + труд ${d.labor} = ${values[3]}; с риском ${values[4]}; ещё одна база → ${values[5]}; с содержанием ${values[6]} Б. Возмещение уже включено.</p></details><div class="rm-grid"><article><h3>${stages[d.phase]} ${d.round ? ` / ${d.round} из ${d.limit || "?"}` : ""}</h3>${controls}</article><article><h3>${esc(d.client) || "Досье заказчика"}</h3><p>${esc(d.job)}</p><p>Переговорщик: ${esc(actors.find((a) => a.id === d.lead)?.name || "—")} · участники: ${crew.map((a) => esc(a.name)).join(", ")}</p><p>Узнали мы: ${esc(d.known.join(", ") || "—")} / заказчик: ${esc(d.seen.join(", ") || "—")}</p><p>Поддержка: ${d.support.map((i) => skillList[i]).join(", ") || "—"}</p><label>Открытые сведения, реплики, условия<textarea data-field="notes">${esc(d.notes)}</textarea></label><h3>Протокол</h3>${[
    ...d.log,
  ]
    .reverse()
    .map((x) => `<p>${esc(x)}</p>`)
    .join(
      "",
    )}</article></div></section><footer>Каждый ход сохраняется. Секреты не записывайте в общий лист.${d.tier && d.phase !== "rejected" ? `<strong>${tiers[d.tier - 1]} · ${values[d.tier - 1]} Б</strong>` : ""}</footer>`;
}
import { draft, jobView, plan, updateTotal } from "./job.mjs";
export function mountContract(root, api) {
  let d = api.record || deal(),
    busy = false;
  const actors = api.actors;
  function totals() {
    if (
      ["draft", "done", "rejected"].includes(d.phase) ||
      (d.phase !== "setup" && d.pricingVersion === 4)
    )
      return;
    if (d.team.some((id) => !actors.some((a) => a.id === id))) return;
    d.pricingVersion = 4;
    d.lines = [];
    d.labor = d.upkeep = 0;
    d.risk = d.team.length * d.legs;
    for (const a of actors.filter((a) => d.team.includes(a.id))) {
      const st = stats(a.data);
      d.lines.push(
        `${a.name}: ${st.threshold} Б на жизнь, ${st.upkeep} Б на вещи`,
      );
      d.labor += st.threshold;
      d.upkeep += st.upkeep;
    }
  }
  function paint() {
    totals();
    root.innerHTML =
      d.phase === "draft"
        ? jobView(d, actors, api.name, api.gm)
        : sheet(d, actors, api.name, api.gm);
    if (d.phase === "draft") updateTotal(root, d);
    if (api.readonly)
      root
        .querySelectorAll("input,button,textarea,select")
        .forEach((el) => (el.disabled = true));
  }
  root.oninput = ({ target: e }) => {
    if (api.readonly || busy) return;
    if (e.dataset.offer && d.phase === "draft") {
      d.offers[e.dataset.offer] = e.value;
      return;
    }
    const k = e.dataset.field;
    if (k)
      d[k] =
        e.type === "number"
          ? Math.max(0, Math.min(9999, Math.trunc(+e.value)))
          : e.value;
    if (d.phase === "draft") updateTotal(root, d);
  };
  root.onchange = ({ target: e }) => {
    if (api.readonly || busy) return;
    const { member, choice, flag, field } = e.dataset;
    if (member)
      d.team = e.checked
        ? [...new Set([...d.team, member])]
        : d.team.filter((id) => id !== member);
    else if (choice === "lead") {
      d.lead = e.value;
      if (d.lead && !d.team.includes(d.lead)) d.team.push(d.lead);
    } else if (flag) d[flag] = e.checked;
    else if (field !== "legs") return;
    paint();
  };
  root.onclick = async (e) => {
    const cmd = e.target.closest("button")?.dataset.action;
    if (!cmd || busy || api.readonly) return;
    busy = root.inert = true;
    const old = structuredClone(d);
    try {
      api.validate?.();
      if (d.team.some((id) => !actors.some((a) => a.id === id)))
        throw Error(
          "Не видны все Добытчики. Проверьте права Observer или откройте лист ведущим.",
        );
      if (d.phase === "draft") {
        const next = await plan(d, cmd, api);
        if (!next) return;
        d = next;
        totals();
        await api.save(d);
        paint();
        return;
      }
      totals();
      const opts = Object.fromEntries(
        [...root.querySelectorAll("[data-choice]")].map((e) => [
          e.dataset.choice,
          e.value,
        ]),
      );
      const { who, kind, trait, reveal, speaker, goal, first } = opts;
      const skill = Number(opts.skill);
      const a = { who, kind, trait, reveal, skill: +opts.help };
      const check = async (id, i) => {
        const actor = actors.find((x) => x.id === id);
        if (!actor || !d.team.includes(id))
          throw Error("Выберите участника команды");
        const rank = actor.data.s[i],
          index = d.support.indexOf(i),
          boost = id === d.lead && index >= 0 ? 2 : 0;
        const label = actor.name + " · " + skillList[i];
        if (i === 15 && actor.data.spot === 6) {
          Object.assign(a, { ok: true, rank, b: 0 });
          d.log.push(label + " · Делец, успех");
          return;
        }
        const [b, r] = await api.roll(actor, label, rank + boost);
        const initial = resolveCheck(b, r, rank + boost);
        const remaining = actor.data.will - (d.willSpent[id] || 0);
        const choice =
          remaining > 0 && api.will ? await api.will(initial, remaining) : null;
        if (choice) d.willSpent[id] = (d.willSpent[id] || 0) + 1;
        Object.assign(a, resolveCheck(b, r, rank + boost, choice));
        if (boost) d.support.splice(index, 1);
        d.log.push(
          `${label}: ${a.b}+${a.rank} / ${a.r} · ${a.result}${choice ? " · −1 Воля (спишите на листе)" : ""}`,
        );
      };
      if (!api.gm && ["more", "last", "client"].includes(cmd))
        throw Error("Решает Рынок");
      if (cmd === "price") {
        if (!api.gm) throw Error("Цену определяет Рынок");
        if (d.demand) throw Error("Цена уже определена");
        [d.demand, d.supply] = await api.roll(null, "Равновесная цена");
        d.log.push(`Равновесная цена: ${d.demand} + ${d.supply}`);
      } else if (cmd !== "save") {
        if (cmd === "open") {
          if (!d.demand || !d.lead)
            throw Error("Выберите переговорщика и бросьте цену");
          if (d.team.every((id) => d.prepared.includes(id)) && !d.prepWin)
            d.low = true;
          await check(d.lead, 20);
          if (!a.ok) await api.secret();
        }
        if (cmd === "start") {
          if (!d.limit && !api.gm) throw Error("Порядок определяет Рынок");
          d.first = first;
        }
        if (cmd === "prep") {
          await check(who, skill);
          d.log.push("Подготовка: " + goal);
          d.prepWin = !!(d.prepWin || a.ok);
        }
        if (cmd === "pitch") {
          if (kind === "read" && d.known.includes(reveal))
            throw Error("Эта черта уже известна");
          await check(
            speaker,
            { talk: 16, lie: 18, read: 17, leave: 19, block: 19 }[kind],
          );
          d.log.push(
            actions[kind] + (trait && kind !== "read" ? " · " + trait : ""),
          );
          if (kind === "read") a.trait = "";
        }
        if (cmd === "client") {
          if (kind === "trait") {
            if (!d.seen.includes(trait) || d.spent.includes("pc:" + trait))
              throw Error("Черта неизвестна или уже использована");
            await check(speaker, 18);
          }
          d.log.push("Заказчик: " + clientMoves[kind]);
        }
        if (cmd === "trick") {
          if (!who) throw Error("Нет свободного напарника");
          if (kind === "intel" && d.known.includes(reveal))
            throw Error("Эта черта уже известна");
          if (kind !== "partner") await check(who, skill);
          a.trait = reveal;
          d.log.push(
            "Уловка: " +
              tricks[kind] +
              " · " +
              actors.find((a) => a.id === who).name,
          );
        }
        if (cmd === "close") await check(d.lead, 20);
        if (cmd === "defend") await check(who, skill);
        step(d, cmd, a);
        if (cmd === "open" || cmd === "close" || cmd === "defend")
          d.log.push(
            stages[d.phase] +
              (d.tier ? " · " + prices(d)[d.tier - 1] + " Б" : ""),
          );
      }
      await api.save(d);
      paint();
    } catch (err) {
      d = old;
      api.warn(err.message);
    } finally {
      busy = root.inert = false;
    }
  };
  paint();
}
export class ContractSheet extends ActorSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["red-markets-ru", "sheet", "actor"],
      template: "systems/red-markets-ru/sheet.hbs",
      width: 918,
      height: 785,
      resizable: true,
      submitOnChange: false,
      submitOnClose: false,
      closeOnSubmit: false,
    });
  }
  async _updateObject() {}
  activateListeners(html) {
    super.activateListeners(html);
    const actor = this.actor;
    let source = actor.system.record;
    const actors = game.actors
      .filter(
        (a) =>
          a.type === "taker" && a.testUserPermission(game.user, "OBSERVER"),
      )
      .map((a) => ({
        id: a.id,
        name: a.name,
        actor: a,
        data: a.system.record ? JSON.parse(a.system.record) : fresh(),
      }));
    mountContract(html.find(".rm")[0], {
      gm: game.user.isGM,
      readonly: !this.isEditable,
      actors,
      name: actor.name,
      record: source
        ? JSON.parse(source)
        : actor.type === "job"
          ? draft()
          : null,
      confirmJob: () =>
        Dialog.confirm({
          title: "Начать переговоры?",
          content:
            "<p>Этот лист перейдёт в режим контракта. Обратного перехода нет. Если хотите оставить отдельный черновик, сначала дублируйте актёра.</p>",
          defaultYes: false,
        }),
      single: async (label) => {
        const r = await new Roll("1d10[Чёрный]").evaluate();
        await r.toMessage({
          speaker: ChatMessage.getSpeaker({ actor }),
          flavor: esc(label),
        });
        return r.total;
      },
      forecast: async (best) => {
        const r = await new Roll("1d10[Красный]").evaluate();
        await r.toMessage(
          {
            speaker: ChatMessage.getSpeaker({ actor }),
            flavor: `Прогноз против ${best}: ${r.total > best ? "есть ошибка" : "подтверждён"}`,
          },
          { rollMode: "blindroll" },
        );
      },
      warn: (s) => ui.notifications.warn(s),
      validate: () => {
        if (actor.system.record !== source)
          throw Error("Обновите контракт перед ходом");
      },
      save: async (d) => {
        if (source !== actor.system.record)
          throw Error("Лист уже изменился. Откройте его заново.");
        const next = JSON.stringify(d);
        await actor.update({ "system.record": next });
        source = next;
      },
      roll: async (actorData, label, mod) => {
        const roll = await new Roll("1d10[Чёрный] + 1d10[Красный]").evaluate();
        const [b, r] = roll.dice.map((d) => d.total);
        await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: actorData?.actor || actor }),
          content: actorData
            ? card(label, b, r, mod)
            : `Спрос ${b} + предложение ${r} = ${b + r} Б`,
          rolls: [roll],
        });
        return [b, r];
      },
      will: async ({ b, r, result, rank }, remaining) => {
        if (result === "Критический успех") return null;
        const actions = {
          swap: "Поменять кубики",
          raise: "Сделать успех критическим",
          reduce: "Снять критический провал",
        };
        const choice =
          result === "Критический провал"
            ? "reduce"
            : result === "Успех"
              ? "raise"
              : "swap";
        if (choice === "swap" && r + rank <= b) return null;
        return (await Dialog.confirm({
          title: "Воля · " + remaining,
          content: `<p>${b} + ${rank} / ${r} · ${result}</p><p>${actions[choice]}? Спишите 1 Волю в анкете вручную после переговоров.</p>`,
          defaultYes: false,
        }))
          ? choice
          : null;
      },
      secret: async () => {
        const roll = await new Roll("1d10[Чёрный]").evaluate();
        await ChatMessage.create(
          {
            speaker: ChatMessage.getSpeaker({ actor }),
            content: `${esc(actor.name)} · тайный срок: ${Math.ceil(roll.total / 2)} раундов`,
            rolls: [roll],
          },
          { rollMode: "blindroll" },
        );
      },
    });
  }
}
