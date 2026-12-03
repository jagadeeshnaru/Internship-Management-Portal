import { useEffect, useState } from "react";
import { Sun, Moon, Monitor } from "lucide-react";
import { applyTheme, getStoredTheme, watchSystemTheme } from "../utils/theme.js";

const ThemeToggle = () => {
  const [theme, setTheme] = useState(getStoredTheme);

  useEffect(() => {
    applyTheme(theme);

    return watchSystemTheme(() => {
      if (theme === "system") applyTheme("system");
    });
  }, [theme]);

  const modes = [
    { id: "light", icon: Sun, label: "Light Mode" },
    { id: "dark", icon: Moon, label: "Dark Mode" },
    { id: "system", icon: Monitor, label: "System Mode" }
  ];

  return (
    <div className="flex items-center bg-slate-100 dark:bg-slate-900/60 p-1.5 rounded-2xl border border-slate-200/40 dark:border-slate-800/40 shadow-inner select-none transition-all duration-300">
      {modes.map((mode) => {
        const Icon = mode.icon;
        const isActive = theme === mode.id;
        return (
          <button
            key={mode.id}
            onClick={() => setTheme(mode.id)}
            title={mode.label}
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-300 ${
              isActive
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/10 scale-105"
                : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
            }`}
          >
            <Icon size={16} className="stroke-[2.5]" />
          </button>
        );
      })}
    </div>
  );
};

export default ThemeToggle;
