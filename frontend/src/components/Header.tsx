import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { Mark } from "./Mark";
import { cx } from "./ui";
import { applyTheme, initialTheme, type Theme } from "../lib/theme";
import { DEMO, REPO_URL } from "../lib/demo";

const NAV = [
  { to: "/", label: "Campaigns" },
  { to: "/method", label: "Method" },
  { to: "/settings", label: "Settings" },
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const { pathname } = useLocation();
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const active = (to: string) =>
    to === "/" ? pathname === "/" || pathname.startsWith("/campaign") : pathname.startsWith(to);

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
      <div
        className={cx(
          "mx-auto flex h-12 max-w-[1320px] items-center gap-4 rounded-full border border-transparent ps-4 pe-1.5 transition-[background-color,box-shadow] duration-200",
          scrolled && "glass shadow-[var(--shadow-float)]",
        )}
      >
        <Link to="/" className="focus-ring flex items-center gap-2 rounded-full" aria-label="Veyo home">
          <Mark />
          <span className="text-[15px] font-semibold tracking-tight">Veyo</span>
        </Link>
        {DEMO && (
          <a href={REPO_URL} target="_blank" rel="noreferrer" title="Recorded, read-only demo. Run Veyo locally to analyze your own ads."
            className="focus-ring rounded-full border border-border px-2 py-0.5 text-[11px] text-faint transition-colors duration-150 hover:text-foreground">
            Demo
          </a>
        )}
        <nav className="ms-auto flex items-center gap-2" aria-label="Primary">
          {NAV.map((item, index) => (
            <span key={item.to} className="flex items-center gap-2">
              {index > 0 && <span className="text-sm text-faint/40">/</span>}
              <NavLink
                to={item.to}
                className="focus-ring relative rounded-sm pb-1 text-sm transition-colors duration-150"
              >
                <span className={active(item.to) ? "text-foreground" : "text-faint hover:text-muted"}>
                  {item.label}
                </span>
                {active(item.to) && (
                  <motion.span
                    layoutId="nav-underline"
                    className="absolute inset-x-0 bottom-0 h-px bg-foreground/40"
                    transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                  />
                )}
              </NavLink>
            </span>
          ))}
        </nav>
        <button
          onClick={() => {
            const next = theme === "dark" ? "light" : "dark";
            applyTheme(next);
            setTheme(next);
          }}
          className="pressable focus-ring relative flex size-9 items-center justify-center rounded-full bg-surface shadow-[var(--shadow-border)]"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={theme}
              initial={{ scale: 0.25, opacity: 0, filter: "blur(4px)" }}
              animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
              exit={{ scale: 0.25, opacity: 0, filter: "blur(4px)" }}
              transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            >
              {theme === "dark" ? <Sun className="size-4" strokeWidth={1.75} /> : <Moon className="size-4" strokeWidth={1.75} />}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
    </header>
  );
}
