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
  function paint(keep = false) {
    const top = keep ? root.querySelector("section")?.scrollTop : 0;
    const opened = keep
      ? [...root.querySelectorAll("details")].map((e) => e.open)
      : [];
    root.innerHTML = render(d, page, w);
    root
      .querySelectorAll("details")
      .forEach((el, i) => (el.open = !!opened[i]));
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
      while (d.deps.length > d.p[4] && !d.deps.at(-1)?.trim()) d.deps.pop();
      d.relations = d.relations.slice(0, d.deps.length);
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
        `Порог безубыточности · ${t.threshold} Б / Бюджет ${t.planned} Б · Остаток ${d.income - t.planned} Б`;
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
        img: item.img,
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
    if (["spot", "campaign", "p.0", "p.2", "p.5"].includes(e.target.dataset.k))
      paint(true);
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
      if (cmd === "use") {
        const el = root.querySelector(`[data-use="${key}"]`);
        if (!el.value) return api.warn("Выберите навык");
        const n = Number(el.value);
        const label =
          d.gear[key].name + " · " + el.selectedOptions[0].textContent;
        if (n < skills.length)
          return await api.roll(
            label,
            d.s[n],
            d.p[skills[n][0]],
            n === 15 && d.spot === 6,
            [0, 1, 3].includes(n),
          );
        return await api.roll(
          label,
          [...d.profs, ...d.specs][n - skills.length].rank,
          undefined,
          false,
          n >= skills.length + d.profs.length,
        );
      }
      if (cmd === "initiative")
        return await api.single("Инициатива", d.p[1], true);
      if (cmd === "potential")
        return await api.single(
          ["STR", "SPD", "ADP", "INT", "CHA", "WIL"][+key],
          d.p[key],
          false,
        );
      if (cmd === "roll") {
        const i = +index;
        if (key === "free") return await api.roll("Проверка", 0);
        if (key === "s")
          return await api.roll(
            skills[i][1],
            d.s[i],
            d.p[skills[i][0]],
            d.spot === 6 && i === 15,
            [0, 1, 3].includes(i),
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
