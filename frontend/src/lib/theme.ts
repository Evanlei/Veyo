const KEY = "veyo.theme";
export type Theme = "light" | "dark";

export function initialTheme(): Theme {
  const saved = localStorage.getItem(KEY);
  if (saved === "light" || saved === "dark") return saved;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Swap themes without every color transition firing at once. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  root.classList.toggle("dark", theme === "dark");
  localStorage.setItem(KEY, theme);
  void root.offsetHeight; // force a style flush
  requestAnimationFrame(() => root.classList.remove("theme-switching"));
}
