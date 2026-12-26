import { mark } from "./folio.mjs";
import { fresh, stats, errors, skills } from "./rules.mjs";
import { extras } from "./upgrades.mjs";
import { catalog } from "./gear.mjs";
import { kit, render } from "./view.mjs";
export function mount(root, record, name, api) {
  let d = record ?? fresh(),
    page = 0,
    w = false,
    prior,
    busy = false;
  d.name = name;
  d.avatar = api.avatar ?? d.avatar ?? "";
  d.font ??= 0;
  function paint(keep = false) {
    const top = keep ? root.querySelector("section")?.scrollTop : 0;
    root.dataset.font = d.font;
    root.innerHTML = render(d, page, w);
    root.querySelector("section").scrollTop = top || 0;
    if (api.readonly)
      root
        .querySelectorAll(
          'input,textarea,select,button:not([data-cmd^="tab:"])',
        )
        .forEach((x) => (x.disabled = true));
  }
  function field(e) {
    const el = e.target,
      k = el.dataset.k;
    if (!k || api.readonly) return;
    const parts = k.split("."),
      key = parts.pop();
    let obj = d;
    for (const p of parts) {
      if (!Object.hasOwn(obj, p)) return;
      obj = obj[p];
    }
    if (!Object.hasOwn(obj, key) && !(Array.isArray(obj) && /^\d+$/.test(key)))
      return;
    obj[key] =
      el.type === "number"
        ? Math.max(+el.min, Math.min(+el.max, Math.trunc(+el.value)))
        : el.tagName === "SELECT"
          ? +el.value
          : el.value;
    if (w && k === "p.4") {
      while (d.deps.length < d.p[4]) d.deps.push("");
      d.deps.length = d.p[4];
      d.relations = d.relations.slice(0, d.p[4]);
    }
    if (k.startsWith("human.")) {
      const bar = el.closest(".rm-row").querySelector("progress");
      bar.value = obj[key];
      bar.nextElementSibling.textContent = [
        "Норма",
        "Трещина",
        "Надлом",
        "Срыв",
      ][Math.floor(obj[key] / 5)];
    }
    if (!w && (k.startsWith("costs.") || k === "income")) {
      const t = stats(d);
      root.querySelector("section h3").textContent =
        `Порог безубыточности · ${t.threshold} Б / Разница · ${d.income - t.threshold} Б`;
    }
    if (w && k.endsWith(".mods")) {
      obj.extra = el.value.split(/[,;]+/).filter((v) => v.trim()).length;
      el.closest("article").querySelector('[data-k$=".extra"]').value =
        obj.extra;
    }
    if (w) {
      const t = stats(d);
      root.querySelector("aside").textContent =
        `Осталось / потенциал ${t.potential} · навыки ${t.skills} · баунти ${t.cash}`;
    }
  }
  root.ondragover = (e) => e.preventDefault();
  root.ondrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy || api.readonly || !api.readDrop) return;
    busy = true;
    try {
      const item = await api.readDrop(e);
      if (!item) return;
      if (!["gear", "vehicle"].includes(item.type))
        return api.warn("Свойство добавляется в карточку предмета");
      if (w && item.type === "vehicle")
        return api.warn("Транспорт нельзя купить при создании");
      const s = item.system;
      d.gear.push({
        name: item.name,
        price: Number(s.price),
        upkeep: Number(s.upkeep),
        extra: 0,
        note: s.effect,
        mods: s.mods,
        q: Number(s.q),
        page: s.page,
        info: [
          s.description,
          s.traits,
          s.upgrades,
          item.type === "vehicle"
            ? `Груз: ${s.haul} · За заряд: ${s.fuel} Б`
            : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
      });
      page = w ? 5 : 1;
      paint();
      root.querySelector("section").scrollTop =
        root.querySelector("section").scrollHeight;
    } catch (err) {
      console.error(err);
      api.warn("Не удалось перенести предмет");
    } finally {
      busy = false;
    }
  };
  root.oninput = field;
  root.onchange = (e) => {
    field(e);
    if (e.target.type === "number")
      e.target.value = Math.max(
        +e.target.min,
        Math.min(+e.target.max, Math.trunc(+e.target.value)),
      );
    if (["font", "campaign", "p.0"].includes(e.target.dataset.k)) paint(true);
  };
  root.onclick = async (e) => {
    const button = e.target.closest("button[data-cmd]");
    if (!button || busy) return;
    const [cmd, key, index] = button.dataset.cmd.split(":");
    if (api.readonly && cmd !== "tab") return;
    busy = true;
    try {
      if (cmd === "tab") {
        page = +key;
        paint();
        return;
      }
      if (cmd === "wizard") {
        prior = d;
        d = fresh();
        d.name = prior.name;
        d.avatar = prior.avatar;
        d.font = prior.font;
        w = true;
        page = 0;
      }
      if (cmd === "cancel") {
        d = prior;
        w = false;
        page = 0;
      }
      if (cmd === "portrait")
        return api.portrait?.(d.avatar, (path) => {
          d.avatar = path;
          paint(true);
        });
      if (cmd === "hit") mark(d, +key, +index);
      if (cmd === "alt") {
        d.alt ??= {};
        d.alt[key] = !d.alt[key];
      }
      if (cmd === "spot") d.spot = +key;
      if (cmd === "random") d.spot = (await api.random()) - 1;
      if (cmd === "del") {
        d[key].splice(+index, 1);
        if (key === "deps") d.relations.splice(+index, 1);
      }
      if (cmd === "add")
        d[key].push(
          {
            profs: { name: "", rank: 1 },
            specs: { base: 1, name: "", rank: 1 },
            deps: "",
            gear: {
              name: "",
              price: 1,
              upkeep: 1,
              extra: 0,
              note: "",
              mods: "",
              q: 10,
            },
          }[key],
        );
      if (cmd === "kit") d.gear.push(...kit(+key));
      if (cmd === "mod") {
        const g = d.gear[key],
          m = extras[catalog.findIndex((x) => x.name === g.name)]?.[index];
        if (m) {
          g.mods = [g.mods, m].filter(Boolean).join(", ");
          g.extra++;
        }
      }
      if (cmd === "buy")
        d.gear.push({ ...catalog[+root.querySelector(".catalog").value] });
      if (cmd === "roll") {
        const i = +index;
        if (key === "free") return await api.roll("Проверка", 0);
        if (key === "s")
          return await api.roll(
            skills[i][1],
            d.s[i],
            d.p[skills[i][0]],
            d.spot === 6 && i === 15,
          );
        const x = d[key][i];
        return await api.roll(x.name, x.rank);
      }
      if (cmd === "finish" || cmd === "save") {
        if (!d.name.trim()) return api.warn("Введите позывной");
        if (w) {
          const a = errors(d);
          if (a.length) {
            paint();
            return api.warn(a[0]);
          }
          if (record && !(await api.ask())) return;
          d.will = d.p[5];
          d.refresh = stats(d).refresh;
          if ([4, 7].includes(d.spot)) d.human[d.crack] = 5;
          if (d.spot === 9) d.human.fill(5);
        }
        root.inert = true;
        try {
          await api.save(d);
        } finally {
          root.inert = false;
        }
        record = d;
        if (w) page = 0;
        w = false;
      }
      paint(!["wizard", "cancel", "finish"].includes(cmd));
    } catch (err) {
      console.error(err);
      api.warn("Не удалось выполнить действие. Проверьте права и данные.");
    } finally {
      busy = false;
    }
  };
  paint();
}
