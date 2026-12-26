import { card, esc } from "./view.mjs";
export async function check(
  label,
  rank,
  { draw, post, options, potential, automatic },
) {
  if (automatic)
    return post(
      `<div class="rm-card">${esc(label)} · Делец: автоматический успех</div>`,
    );
  const choice = await options();
  if (!choice) return;
  const { mode, mod } = choice;
  if (mode === "default") {
    const roll = await draw("1d10[Чёрный]"),
      b = roll.dice[0].total;
    return post(
      `<div class="rm-card">${esc(label)} · Подъём, без навыка<br>Чёрный ${b} / потенциал ${potential}: ${b <= potential ? "Успех" : "Провал"}${choice.attack && b <= potential ? " · Без красного кубика: зону назначает Рынок." : ""}</div>`,
      roll,
    );
  }
  const roll = await draw("1d10[Чёрный] + 1d10[Красный]");
  const [b, r] = roll.dice.map((x) => x.total);
  const suffix = { precision: " · точность", hard: " · сложная" }[mode] ?? "";
  return post(
    card(label + suffix, b, r, rank + mod, mode === "hard", choice.attack),
    roll,
  );
}
