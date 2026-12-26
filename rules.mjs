import { spots, skills } from "./data.mjs";
export * from "./data.mjs";
export function fresh() {
  return {
    name: "",
    weak: "",
    soft: "",
    spot: -1,
    crack: 0,
    detail: "",
    team: "",
    enclave: "",
    campaign: 0,
    plan: "",
    milestones: "",
    story: "",
    contacts: "",
    notes: "",
    p: Array(6).fill(1),
    s: skills.map(() => 0),
    deps: [""],
    relations: [],
    profs: [],
    specs: [],
    gear: [],
    will: 1,
    refresh: 1,
    rations: 10,
    bank: 0,
    human: [0, 0, 0],
    wounds: Array.from({ length: 6 }, () => [0, 0]),
    costs: [1, 1, 0, 0, 0, 0, 0, 0],
    income: 0,
  };
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
export function stats(d) {
  const basic = ["Рюкзак", "Пайки"].filter(
    (name) => !d.gear.some((g) => g.name === name),
  ).length;
  const upkeep = basic + sum(d.gear.map((g) => Number(g.upkeep) || 0));
  const dependents = d.deps.length * (d.spot === 1 ? 2 : 1);
  return {
    potential: 11 - sum(d.p),
    skills:
      20 +
      (d.spot === 0 ? 2 : 0) -
      sum(d.s) -
      sum(d.profs.map((x, i) => x.rank * (i + 1))) -
      sum(d.specs.map((x) => x.rank)),
    cash: (d.spot === 8 ? 20 : 10) - sum(d.gear.map((g) => g.price + g.extra)),
    refresh: Math.max(0, d.p[2] - (d.spot === 8 ? 1 : 0)),
    upkeep,
    threshold: sum(d.costs.slice(0, 2)) + dependents,
    planned: sum(d.costs) + upkeep + dependents,
  };
}
export function errors(d) {
  const a = [],
    t = stats(d);
  if (!d.name.trim() || !d.weak.trim() || !d.soft.trim())
    a.push("Укажите имя, слабость и привязанность");
  if (!spots[d.spot]) a.push("Выберите закалку");
  if ([4, 5].includes(d.spot) && !d.detail.trim())
    a.push("Назовите веру или организацию");
  if (t.potential || d.p.some((n) => n < 1 || n > 3))
    a.push("Потенциалы: 5 очков сверх единиц, максимум 3");
  if (t.skills) a.push(`Остаток навыков: ${t.skills} (нужен 0)`);
  d.s.forEach((v, i) => {
    if (v > d.p[skills[i][0]]) a.push(skills[i][1] + " выше потенциала");
  });
  for (const x of [...d.profs, ...d.specs])
    if (
      !x.name.trim() ||
      x.rank < 1 ||
      x.rank > (x.base === undefined ? d.p[3] : d.s[x.base])
    )
      a.push("Проверьте название и ранг: " + x.name);
  if (d.deps.length !== d.p[4] || d.deps.some((x) => !x.trim()))
    a.push("Укажите по иждивенцу на очко CHA");
  if (t.cash < 0 || d.gear.some((g) => !g.name.trim()))
    a.push("Проверьте бюджет и названия вещей");
  if (
    d.campaign &&
    [d.plan, d.milestones, d.team, d.enclave].some((x) => !x.trim())
  )
    a.push("Нужны план, вехи, команда и анклав");
  return a;
}
export function outcome(b, r, mod = 0) {
  if (
    ![b, r].every((n) => Number.isInteger(n) && n >= 1 && n <= 10) ||
    !Number.isInteger(mod)
  )
    throw RangeError("Нужны два d10 и целая поправка");
  if (b === r) return b % 2 ? "Критический провал" : "Критический успех";
  return b + mod > r ? "Успех" : "Провал";
}
