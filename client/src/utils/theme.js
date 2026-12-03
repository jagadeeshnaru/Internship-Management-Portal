const THEME_STORAGE_KEY = "mindmerge_theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

export const getStoredTheme = () => localStorage.getItem(THEME_STORAGE_KEY) || "system";

export const applyTheme = (theme) => {
  const root = window.document.documentElement;
  const prefersDark = window.matchMedia(DARK_QUERY).matches;
  const shouldUseDark = theme === "dark" || (theme === "system" && prefersDark);

  localStorage.setItem(THEME_STORAGE_KEY, theme);
  root.classList.toggle("dark", shouldUseDark);
  root.dataset.theme = theme;
  root.style.colorScheme = shouldUseDark ? "dark" : "light";
};

export const watchSystemTheme = (callback) => {
  const mediaQuery = window.matchMedia(DARK_QUERY);
  mediaQuery.addEventListener("change", callback);

  return () => mediaQuery.removeEventListener("change", callback);
};
