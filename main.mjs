import { ContractSheet } from "./contract.mjs";
import { registerEquipment, readDrop } from "./items.mjs";
import { mount } from "./ui.mjs";
import { check } from "./roll.mjs";
import { esc } from "./view.mjs";
const id = "red-markets-ru";
const draw = (formula) => new Roll(formula).evaluate();
function options(label, rank, potential, attack) {
  return Dialog.prompt({
    title: "Проверка • Прибыль",
    label: "Бросить",
    rejectClose: false,
    content: `<p><b>${esc(label)}</b> · +${rank}</p><select name="mode"><option value="normal">Обычная</option><option value="precision">На точность</option><option value="hard">Сложная</option>${!rank && potential ? '<option value="default">Подъём: без навыка с разрешения Рынка</option>' : ""}</select><p><label><input type="checkbox" name="attack" ${attack ? "checked" : ""}> Атака по человеку · зона по красному</label></p><p>Поправка (без навыка игнорируется)</p><input type="number" step="1" value="0" name="mod"><p>Спишите заряды вручную. На точность и в сложной проверке нельзя докупать бонус зарядами. Сложная требует критического успеха.</p>`,
    callback: (html) => ({
      attack: html.find("[name=attack]").is(":checked"),
      mode: html.find("[name=mode]").val(),
      mod: Math.trunc(Number(html.find("[name=mod]").val())),
    }),
  });
}
function roll(
  actor,
  label = "Проверка",
  rank = 0,
  potential,
  automatic = false,
  attack = false,
) {
  return check(label, rank, {
    potential,
    automatic,
    draw,
    options: () => options(label, rank, potential, attack),
    post: (content, result) =>
      ChatMessage.create(
        {
          speaker: ChatMessage.getSpeaker({ actor }),
          content,
          rolls: result ? [result] : [],
        },
        { rollMode: game.settings.get("core", "rollMode") },
      ),
  });
}
class TakerSheet extends ActorSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["red-markets-ru", "sheet", "actor"],
      template: `systems/${id}/sheet.hbs`,
      width: 880,
      height: 760,
      resizable: true,
      submitOnChange: false,
      submitOnClose: false,
      closeOnSubmit: false,
    });
  }
  async _updateObject() {} // Only the explicit save action commits the draft.
  activateListeners(html) {
    super.activateListeners(html);
    const actor = this.actor;
    let source = actor.system.record;
    mount(html.find(".rm")[0], source ? JSON.parse(source) : null, actor.name, {
      readonly: !this.isEditable,
      readDrop,
      avatar: actor.img,
      portrait: (current, callback) =>
        new FilePicker({ type: "image", current, callback }).browse(),
      roll: (...args) => roll(actor, ...args),
      single: async (label, value, initiative) => {
        const result = await draw(
          "1d10[Чёрный]" + (initiative ? " + " + Number(value) : ""),
        );
        const b = result.dice[0].total;
        const text = initiative
          ? `${b} + SPD ${value} = ${result.total}`
          : `Подъём · без навыка: ${b} ${b <= value ? "≤" : ">"} ${value} — ${b <= value ? "Успех" : "Провал"}`;
        await ChatMessage.create(
          {
            speaker: ChatMessage.getSpeaker({ actor }),
            content: `<div class="rm-card">${label} · ${text}</div>`,
            rolls: [result],
          },
          { rollMode: game.settings.get("core", "rollMode") },
        );
        if (initiative && game.combat) {
          const matches = game.combat.combatants.filter((c) =>
            actor.isToken
              ? c.tokenId === actor.token.id
              : c.actorId === actor.id,
          );
          if (matches.length === 1)
            await game.combat.setInitiative(matches[0].id, result.total);
          else
            ui.notifications.info(
              "Инициатива в чате: нужен один участник боя с этим актёром.",
            );
        }
      },
      random: async () => (await draw("1d10")).total,
      ask: () =>
        Dialog.confirm({
          title: "Заменить анкету?",
          content:
            "<p>Создание заменит сохранённый лист, вещи и ранения. Продолжить?</p>",
          defaultYes: false,
        }),
      warn: (s) => ui.notifications.warn(s),
      save: async (d) => {
        if (source !== actor.system.record) throw Error("Лист уже изменён");
        const next = JSON.stringify(d);
        await actor.update(
          {
            name: d.name.trim(),
            img: d.avatar || actor.img,
            "system.record": next,
          },
          { render: false },
        );
        source = next;
        ui.notifications.info("Анкета сохранена");
      },
    });
  }
}
Hooks.once("init", () => {
  registerEquipment(id);
  CONFIG.Actor.typeLabels.job = "TYPES.Actor.job";
  Actors.registerSheet(id, ContractSheet, {
    types: ["job"],
    makeDefault: true,
    label: "Red Markets · Дело → контракт",
  });
  CONFIG.Actor.typeLabels.contract = "TYPES.Actor.contract";
  Actors.registerSheet(id, ContractSheet, {
    types: ["contract"],
    makeDefault: true,
    label: "Red Markets · Контракт",
  });
  CONFIG.Actor.typeLabels.taker = "TYPES.Actor.taker";
  Actors.registerSheet(id, TakerSheet, {
    types: ["taker"],
    makeDefault: true,
    label: "Red Markets · Добытчик",
  });
  game.redMarkets = { roll: () => roll(undefined) };
});
Hooks.on("chatMessage", (_log, msg) => {
  if (msg.trim() !== "/rm") return;
  game.redMarkets.roll().catch((e) => {
    console.error(e);
    ui.notifications.error("Ошибка проверки");
  });
  return false;
});
