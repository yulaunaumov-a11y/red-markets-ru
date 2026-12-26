import { registerEquipment, readDrop } from "./items.mjs";
import { mount } from "./ui.mjs";
import { check } from "./roll.mjs";
import { esc } from "./view.mjs";
const id = "red-markets-ru";
const draw = (formula) => new Roll(formula).evaluate();
function options(label, rank, potential) {
  return Dialog.prompt({
    title: "Проверка • Прибыль",
    label: "Бросить",
    rejectClose: false,
    content: `<p><b>${esc(label)}</b> · +${rank}</p><select name="mode"><option value="normal">Обычная</option><option value="precision">На точность</option><option value="hard">Сложная</option>${!rank && potential ? '<option value="default">Подъём: без навыка с разрешения Рынка</option>' : ""}</select><p>Поправка (без навыка игнорируется)</p><input type="number" step="1" value="0" name="mod"><p>Спишите заряды вручную. На точность и в сложной проверке нельзя докупать бонус зарядами. Сложная требует критического успеха.</p>`,
    callback: (html) => ({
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
) {
  return check(label, rank, {
    potential,
    automatic,
    draw,
    options: () => options(label, rank, potential),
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
  CONFIG.Actor.typeLabels.taker = "Добытчик";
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
