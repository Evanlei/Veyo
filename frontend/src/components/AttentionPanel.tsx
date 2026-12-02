import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Info, Play, TriangleAlert } from "lucide-react";
import { Button, Chip, Empty, Kbd, RoleDot, Segmented, Stat, cx } from "./ui";
import { percent, relative, ago } from "../lib/format";
import { DEFAULT_WEIGHTS, OBJECTIVES, ROLES, ROLE_LABEL } from "../lib/roles";
import type { Campaign, Objective, Role, Run } from "../types";

export function CampaignPlan({
  campaign,
  saving,
  onSave,
}: {
  campaign: Campaign;
  saving: boolean;
  onSave: (plan: Campaign) => void;
}) {
  const [open, setOpen] = useState(false);
  const setObjective = (objective: Objective) => onSave({ objective, weights: DEFAULT_WEIGHTS[objective] });
  const setWeight = (role: Role, weight: number) =>
    onSave({ objective: campaign.objective, weights: { ...campaign.weights, [role]: weight } });
  return (
    <div className="rounded-[14px] bg-subtle p-3">
      <span className="eyebrow block ps-1">Campaign plan</span>
      <div className="mt-2">
        <Segmented
          id="objective"
          size="sm"
          value={campaign.objective}
          onChange={setObjective}
          options={OBJECTIVES.map((o) => ({ key: o.id, label: o.label, title: o.hint }))}
        />
      </div>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="focus-ring mt-2 flex w-full items-center gap-1.5 rounded-md ps-1 text-left text-xs text-faint hover:text-muted"
      >
        <span className="flex flex-wrap gap-x-2.5 gap-y-1">
          {ROLES.map((role) => (
            <span key={role} className="inline-flex items-center gap-1">
              <RoleDot role={role} className="size-1.5" />
              {ROLE_LABEL[role]} <span className="tabular text-muted">×{campaign.weights[role]}</span>
            </span>
          ))}
        </span>
        <ChevronDown className={cx("ms-auto size-3.5 shrink-0 transition-transform duration-200", open && "rotate-180")} strokeWidth={2} />
      </button>
      <div className={cx("grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.2,0,0,1)]", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="overflow-hidden">
          <div className="mt-3 space-y-1.5 border-t border-border pt-3">
            {ROLES.map((role) => (
              <div key={role} className="flex items-center gap-2 ps-1">
                <RoleDot role={role} />
                <span className="w-28 text-[12.5px]">{ROLE_LABEL[role]}</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      disabled={saving}
                      aria-label={`${ROLE_LABEL[role]} weight ${value}`}
                      onClick={() => setWeight(role, value)}
                      className={cx(
                        "focus-ring h-4 w-6 rounded-full transition-colors duration-150",
                        campaign.weights[role] >= value ? "bg-foreground/80" : "bg-surface shadow-[var(--shadow-border)]",
                      )}
                    />
                  ))}
                </div>
              </div>
            ))}
            <p className="ps-1 pt-1 text-[11px] leading-relaxed text-faint">
              Target weight = role weight × target priority. Past analyses keep the plan they were scored with.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Bars({ run }: { run: Run }) {
  const targets = run.metrics!.targets;
  const max = Math.max(...targets.map((t) => Math.max(t.attention_share, t.area_share)), 0.01);
  const ranks = new Map(run.campaign?.targets.map((t) => [t.id, t]));
  return (
    <ul className="space-y-3.5">
      {[...targets]
        .sort((a, b) => b.attention_share - a.attention_share)
        .map((t, i) => {
          const rank = ranks.get(t.id);
          return (
            <li key={t.id}>
              <div className="flex items-baseline gap-2 text-[13px]">
                <RoleDot role={t.role} className="translate-y-[-1px]" />
                <span className="font-medium">{t.label}</span>
                <span className="text-xs text-faint">w{t.weight}</span>
                {rank && rank.planned_rank !== rank.actual_rank && (
                  <span className="text-[11px] text-faint">planned #{rank.planned_rank}</span>
                )}
                <span className="tabular ms-auto font-medium">{percent(t.attention_share)}</span>
                <span
                  className={cx(
                    "tabular w-12 text-right text-xs",
                    t.relative_attention >= 1 ? "text-positive" : "text-faint",
                  )}
                >
                  {relative(t.relative_attention)}
                </span>
              </div>
              <div className="relative mt-1.5 h-1.5 rounded-full bg-subtle">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ background: `var(--role-${t.role})` }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(t.attention_share / max) * 100}%` }}
                  transition={{ duration: 0.6, delay: i * 0.05, ease: [0.23, 1, 0.32, 1] }}
                />
                <div
                  className="absolute -top-0.5 -bottom-0.5 w-px bg-foreground/50"
                  style={{ left: `${(t.area_share / max) * 100}%` }}
                  title={`Area share ${percent(t.area_share)}`}
                />
              </div>
            </li>
          );
        })}
    </ul>
  );
}

export function AttentionPanel({
  run,
  history,
  canAnalyze,
  blocker,
  analyzing,
  onAnalyze,
  onPickRun,
}: {
  run?: Run;
  history: Run[];
  canAnalyze: boolean;
  blocker?: string;
  analyzing: boolean;
  onAnalyze: () => void;
  onPickRun: (id: string) => void;
}) {
  const completed = run?.status === "completed" ? run : undefined;
  const leader = completed?.metrics?.targets.find((t) => t.id === completed.campaign?.attention_leader);
  const planned = completed?.metrics?.targets.find((t) => t.id === completed.campaign?.priority_leader);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-faint">{blocker ?? "DeepGaze IIE on CPU. The first run loads the model."}</p>
        <Button
          variant="primary"
          size="sm"
          icon={<Play className="size-3 fill-current" strokeWidth={2} />}
          trailing={<Kbd>⌘↵</Kbd>}
          loading={analyzing}
          disabled={!canAnalyze}
          onClick={onAnalyze}
        >
          {analyzing ? "Analyzing" : completed ? "Re-run" : "Analyze"}
        </Button>
      </div>

      <AnimatePresence initial={false} mode="wait">
        {run?.status === "failed" ? (
          <motion.div key="failed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex gap-2 rounded-[14px] border border-negative/20 bg-negative/5 p-3 text-[13px] text-negative">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {run.error}
          </motion.div>
        ) : completed?.metrics && completed.campaign ? (
          <motion.div key={completed.id} initial={{ opacity: 0, y: 8, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(4px)", transition: { duration: 0.15 } }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-5">
            <dl className="grid grid-cols-3 gap-3">
              <Stat label="Priority lift" value={relative(completed.campaign.weighted_lift)}
                hint="Weighted attention ÷ area" tone={completed.campaign.weighted_lift >= 1 ? "positive" : "negative"} />
              <Stat label="Priority share" value={(completed.campaign.weighted_share * 100).toFixed(1)} unit="%" hint="Weighted mean" />
              <Stat label="On targets" value={(completed.metrics.attention_share * 100).toFixed(1)} unit="%"
                hint={`${percent(completed.metrics.area_share)} of pixels`} />
            </dl>
            <div className={cx("flex items-start gap-2 rounded-[14px] p-3 text-[13px]",
              completed.campaign.aligned ? "bg-positive/8 text-positive" : "bg-amber-500/10 text-amber-700 dark:text-amber-300")}>
              {completed.campaign.aligned ? <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2} /> : <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />}
              <span>
                {completed.campaign.aligned
                  ? <><strong className="font-semibold">{leader?.label}</strong> draws the most predicted attention, and it's the plan's top priority.</>
                  : <><strong className="font-semibold">{leader?.label}</strong> draws the most predicted attention, but the plan ranks <strong className="font-semibold">{planned?.label}</strong> first.</>}
              </span>
            </div>
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="eyebrow">Attention by element</span>
                <span className="flex items-center gap-1.5 text-[11px] text-faint">
                  <span className="h-2.5 w-px bg-foreground/50" /> area share
                </span>
              </div>
              <Bars run={completed} />
            </div>
            {!!completed.competing_regions?.length && (
              <div>
                <span className="eyebrow">Competing regions</span>
                <p className="mt-1 text-xs text-faint">Peaks outside every marked target. Toggle them on the canvas.</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {completed.competing_regions.map((r, i) => (
                    <Chip key={i} className="tabular">Region {i + 1} · {percent(r.attention_share)}</Chip>
                  ))}
                </div>
              </div>
            )}
            <p className="font-mono text-[10.5px] leading-relaxed text-faint">
              {completed.model?.model} · {completed.model?.device} · centerbias {completed.model?.centerbias} ·{" "}
              {completed.cached ? "cached map" : `${completed.seconds?.toFixed(1)}s`} · {completed.model?.source_commit?.slice(0, 7)}
            </p>
          </motion.div>
        ) : !analyzing ? (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="rounded-[14px] bg-subtle">
            <Empty icon={<Play className="size-4" strokeWidth={1.75} />} title="No analysis for this variant">
              Run the model to see where predicted attention lands and how well it follows the campaign plan.
            </Empty>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {history.length > 1 && (
        <div className="border-t border-border pt-4">
          <span className="eyebrow">History</span>
          <ul className="mt-2 space-y-0.5">
            {history.map((h) => (
              <li key={h.id}>
                <button onClick={() => onPickRun(h.id)}
                  className={cx("focus-ring flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12.5px] transition-colors duration-150",
                    h.id === run?.id ? "bg-subtle" : "hover:bg-subtle/60")}>
                  <span className={cx("size-1.5 rounded-full", h.status === "completed" ? "bg-positive" : h.status === "failed" ? "bg-negative" : "bg-amber-500")} />
                  <span className="text-muted">{ago(h.created_at)}</span>
                  <span className="text-faint">{h.campaign?.objective}</span>
                  {h.campaign && <span className="tabular ms-auto">{relative(h.campaign.weighted_lift)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
