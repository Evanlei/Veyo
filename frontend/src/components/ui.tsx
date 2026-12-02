import { motion, type HTMLMotionProps } from "motion/react";
import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export const cx = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(" ");

/* Entrances: opacity + 4px blur + 12px rise over 300ms, staggered 100ms (better-ui). */
const ENTER = { duration: 0.3, ease: [0.23, 1, 0.32, 1] as const };
export function Stagger({
  children,
  className,
  delay = 0,
  ...rest
}: HTMLMotionProps<"div"> & { delay?: number }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="shown"
      variants={{
        hidden: {},
        shown: { transition: { staggerChildren: 0.1, delayChildren: delay } },
      }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
export function Item({ children, className, ...rest }: HTMLMotionProps<"div">) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 12, filter: "blur(4px)" },
        shown: { opacity: 1, y: 0, filter: "blur(0px)", transition: ENTER },
      }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
export function Button({
  variant = "secondary",
  size = "md",
  loading,
  icon,
  trailing,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: "sm" | "md";
  loading?: boolean;
  icon?: ReactNode;
  trailing?: ReactNode;
}) {
  const styles: Record<Variant, string> = {
    primary:
      "bg-foreground text-background shadow-[0_1px_2px_rgba(0,0,0,.12),0_4px_12px_-2px_rgba(0,0,0,.18)] hover:bg-foreground/90",
    secondary:
      "bg-surface text-foreground shadow-[var(--shadow-border)] border border-transparent hover:shadow-[var(--shadow-border-hover)]",
    ghost: "text-muted hover:text-foreground hover:bg-subtle",
    danger: "text-negative hover:bg-negative/10",
  };
  return (
    <button
      className={cx(
        "pressable focus-ring inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50",
        size === "md" ? "h-9 text-[13.5px]" : "h-7 text-[12.5px]",
        size === "md"
          ? cx(icon ? "ps-3" : "ps-4", trailing ? "pe-3" : "pe-4")
          : cx(icon ? "ps-2.5" : "ps-3", trailing ? "pe-2.5" : "pe-3"),
        styles[variant],
        className,
      )}
      disabled={rest.disabled || loading}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-3.5 animate-spin" strokeWidth={2} /> : icon}
      {children}
      {trailing}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cx(
        "pressable focus-ring inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-foreground disabled:opacity-40",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] border border-border bg-subtle px-1 font-mono text-[10px] text-faint">
      {children}
    </kbd>
  );
}

export function Chip({
  children,
  className,
  tone = "neutral",
}: {
  children: ReactNode;
  className?: string;
  tone?: "neutral" | "accent" | "positive" | "negative" | "amber";
}) {
  const tones = {
    neutral: "bg-subtle text-muted border-border/70",
    accent: "bg-accent-soft text-accent border-accent/15",
    positive: "bg-positive/10 text-positive border-positive/15",
    negative: "bg-negative/10 text-negative border-negative/15",
    amber: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* "Me / Builds / Notes" style tabs with a shared underline (jmo). */
export function SlashTabs<T extends string>({
  tabs,
  value,
  onChange,
  id,
  className,
}: {
  tabs: { key: T; label: string; count?: number }[];
  value: T;
  onChange: (key: T) => void;
  id: string;
  className?: string;
}) {
  return (
    <div className={cx("flex items-center gap-2", className)} role="tablist">
      {tabs.map((tab, index) => (
        <span key={tab.key} className="flex items-center gap-2">
          {index > 0 && <span className="text-sm text-faint/40">/</span>}
          <button
            role="tab"
            aria-label={tab.count !== undefined ? `${tab.label}, ${tab.count}` : tab.label}
            aria-selected={value === tab.key}
            onClick={() => onChange(tab.key)}
            className="focus-ring relative rounded-sm pb-1 text-sm transition-colors duration-150"
          >
            <span className={value === tab.key ? "text-foreground" : "text-faint hover:text-muted"}>
              {tab.label}
              {tab.count !== undefined && (
                <span className="tabular ms-1 text-faint/70">{tab.count}</span>
              )}
            </span>
            {value === tab.key && (
              <motion.span
                layoutId={`slash-${id}`}
                className="absolute inset-x-0 bottom-0 h-px bg-foreground/40"
                transition={{ type: "spring", duration: 0.3, bounce: 0 }}
              />
            )}
          </button>
        </span>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  id,
  size = "md",
}: {
  options: { key: T; label: ReactNode; title?: string }[];
  value: T;
  onChange: (key: T) => void;
  id: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      className={cx(
        "inline-flex rounded-full bg-subtle p-0.5",
        size === "md" ? "h-8" : "h-7",
      )}
      role="radiogroup"
    >
      {options.map((option) => (
        <button
          key={option.key}
          role="radio"
          aria-checked={value === option.key}
          aria-label={typeof option.label === "string" ? option.label : option.key}
          title={option.title}
          onClick={() => onChange(option.key)}
          className={cx(
            "focus-ring relative inline-flex items-center gap-1.5 rounded-full px-3 font-medium transition-colors duration-150",
            size === "md" ? "text-[12.5px]" : "text-[12px]",
            value === option.key ? "text-foreground" : "text-faint hover:text-muted",
          )}
        >
          {value === option.key && (
            <motion.span
              layoutId={`seg-${id}`}
              className="absolute inset-0 rounded-full bg-surface shadow-[var(--shadow-border)]"
              transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            />
          )}
          <span className="relative inline-flex items-center gap-1.5">{option.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Stat({
  label,
  value,
  unit,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  hint?: ReactNode;
  tone?: "positive" | "negative";
}) {
  return (
    <div className="min-w-0">
      <dt className="eyebrow">{label}</dt>
      <dd
        className={cx(
          "tabular mt-1.5 text-[28px] leading-none font-semibold tracking-tight",
          tone === "positive" && "text-positive",
          tone === "negative" && "text-negative",
        )}
      >
        {value}
        {unit && <span className="ms-0.5 text-base font-medium text-faint">{unit}</span>}
      </dd>
      {hint && <p className="mt-1.5 text-xs text-faint">{hint}</p>}
    </div>
  );
}

export function Empty({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {icon && (
        <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-subtle text-faint">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold">{title}</h3>
      {children && <p className="mt-1 max-w-[34ch] text-[13px] leading-relaxed text-faint">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function RoleDot({ role, className }: { role: string; className?: string }) {
  return (
    <span
      className={cx("inline-block size-2 shrink-0 rounded-full", className)}
      style={{ background: `var(--role-${role})` }}
    />
  );
}
