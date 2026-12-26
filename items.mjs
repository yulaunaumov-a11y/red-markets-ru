import { esc } from "./view.mjs";
const labels = {
  gear: "Снаряжение",
  vehicle: "Транспорт",
  quality: "Свойство",
};
export async function readDrop(event) {
  const data = TextEditor.getDragEventData(event);
  if (data.type === "Item") return Item.fromDropData(data);
}
export class EquipmentSheet extends ItemSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["red-markets-ru", "sheet", "item"],
      template: "systems/red-markets-ru/sheet.hbs",
      width: 620,
      height: 710,
      resizable: true,
      submitOnChange: false,
      submitOnClose: false,
      closeOnSubmit: false,
    });
  }
  async getData(options) {
    const data = await super.getData(options);
    this.qualities = [];
    if (this.item.type !== "quality" && this.isEditable) {
      const pack = game.packs.get("red-markets-ru.qualities");
      if (pack)
        this.qualities = [...(await pack.getDocuments())].sort((a, b) =>
          a.name.localeCompare(b.name, "ru"),
        );
    }
    return data;
  }
  activateListeners(html) {
    const root = html.find(".rm")[0],
      { type, name, system: s } = this.item;
    const num = (key, label) =>
      `<label>${label}<input type="number" name="system.${key}" data-dtype="Number" min="0" step="1" value="${Number(s[key] || 0)}"></label>`;
    const area = (key, label) =>
      `<label>${label}<textarea name="system.${key}">${esc(s[key])}</textarea></label>`;
    const picker = `<div class="rm-row"><select aria-label="Свойство">${this.qualities.map((q, i) => `<option value="${i}">${esc(q.name)}</option>`).join("")}</select><button type="button" class="attach">＋ Свойство</button></div><small>Выберите свойство или перетащите его сюда. Текст можно изменить перед сохранением.</small>`;
    root.innerHTML = `<header><small>RED MARKETS / ${labels[type]}</small><strong>${esc(name)}</strong></header><section class="equipment">${type === "quality" ? "" : `<img class="item-art" data-edit="img" src="${esc(this.item.img || "icons/svg/item-bag.svg")}" alt="${esc(name)}">`}<label>Название<input name="name" required value="${esc(name)}"></label><div class="rm-row">${num("page", "Страница")}${type === "quality" ? "" : num("price", type === "gear" ? "Цена на старте" : "Цена") + num("upkeep", "Содержание") + num("q", "Заряды")}${type === "vehicle" ? num("haul", "Груз") + num("fuel", "Б за заряд") : ""}</div>${area("description", "Описание")}${area("effect", "Эффект")}${type === "quality" ? "" : (this.isEditable ? picker : "") + area("traits", "Свойства") + area("upgrades", "Возможные улучшения") + area("mods", "Установленные улучшения")}</section>${this.isEditable ? '<footer><button class="on" type="submit">Сохранить</button></footer>' : ""}`;
    super.activateListeners(html);
    if (!this.isEditable) {
      root
        .querySelectorAll("input,textarea")
        .forEach((el) => (el.readOnly = true));
      return;
    }
    if (type === "quality") return;
    const attach = (q) => {
      if (q?.type !== "quality")
        return ui.notifications.warn("Нужно свойство снаряжения");
      const field = root.querySelector('[name="system.traits"]');
      field.value = [
        field.value,
        `${q.name}: ${q.system.effect || q.system.description}`,
      ]
        .filter(Boolean)
        .join("\n");
      field.focus();
      field.scrollTop = field.scrollHeight;
    };
    root.querySelector(".attach").onclick = () =>
      attach(this.qualities[root.querySelector("select").value]);
    root.ondragover = (e) => e.preventDefault();
    root.ondrop = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        attach(await readDrop(e));
      } catch (err) {
        console.error(err);
        ui.notifications.warn("Не удалось прочитать свойство");
      }
    };
  }
}
export function registerEquipment(id) {
  for (const k of Object.keys(labels))
    CONFIG.Item.typeLabels[k] = "TYPES.Item." + k;
  Items.registerSheet(id, EquipmentSheet, {
    types: Object.keys(labels),
    makeDefault: true,
    label: "Red Markets · Предмет",
  });
}
