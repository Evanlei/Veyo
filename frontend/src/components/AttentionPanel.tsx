import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { ChevronDown, TriangleAlert } from "lucide-react";
import { Button, Empty, Kbd, RoleDot, Segmented, cx } from "./ui";
import { percent, relative, ago } from "../lib/format";
import { DEFAULT_WEIGHTS, OBJECTIVES, ROLES, ROLE_LABEL } from "../lib/roles";
import type { Campaign, Objective, Role, Run } from "../types";

/** Grid-rows disclosure: content keeps its height, nothing jumps. */
function Disclosure({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={cx("grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.2,0,0,1)]", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
      <div className="overflow-hidden" inert={!open}>{children}</div>
    </div>
  );
}

function Toggle({ open, onClick, children }: { open: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-expanded={open}
      className="focus-ring inline-flex items-center gap-1 rounded text-[13px] text-faint transition-colors duration-150 hover:text-foreground">
      {children}
      <ChevronDown className={cx("size-3.5 transition-transform duration-200", open && "rotate-180")} strokeWidth={2} />
    </button>
  );
}

export function CampaignPlan({ campaign, saving, onSave }: { campaign: Campaign; saving: boolean; onSave: (plan: Campaign) => void }) {
  const [open, setOpen] = useState(false);
  const objective = OBJECTIVES.find((o) => o.id === campaign.objective)!;
  const setObjective = (id: Objective) => onSave({ objective: id, weights: DEFAULT_WEIGHTS[id] });
  const setWeight = (role: Role, weight: number) => onSave({ objective: campaign.objective, weights: { ...campaign.weights, [role]: weight } });
  return (
    <div>
      <Toggle open={open} onClick={() => setOpen(!open)}>
        <span>Optimizing for <span className="font-medium text-foreground">{objective.label}</span></span>
      </Toggle>
      <Disclosure open={open}>
        <div className="pt-4">
          <Segmented id="objective" size="sm" value={campaign.objective} onChange={setObjective}
            options={OBJECTIVES.map((o) => ({ key: o.id, label: o.label }))} />
          <p className="mt-2 text-xs text-faint">{objective.hint}</p>
          <div className="mt-4 space-y-2">
            {ROLES.map((role) => (
              <div key={role} className="flex items-center gap-3">
                <span className="w-28 text-[13px] text-muted">{ROLE_LABEL[role]}</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button key={value} disabled={saving} aria-label={`${ROLE_LABEL[role]} weight ${value}`}
                      onClick={() => setWeight(role, value)}
                      className={cx("focus-ring h-1.5 w-6 rounded-full transition-colors duration-150",
                        campaign.weights[role] >= value ? "bg-foreground/70" : "bg-subtle hover:bg-line")} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Disclosure>
    </div>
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
  const [details, setDetails] = useState(false);
  const completed = run?.status === "completed" && run.metrics && run.campaign ? run : undefined;
  const campaign = completed?.campaign;
  const targets = completed ? [...completed.metrics!.targets].sort((a, b) => b.attention_share - a.attention_share) : [];
  const leader = targets.find((t) => t.id === campaign?.attention_leader);
  const planned = targets.find((t) => t.id === campaign?.priority_leader);
  const max = Math.max(...targets.map((t) => t.attention_share), 0.01);

  const action = (
    <Button size="sm" variant={completed ? "ghost" : "primary"} loading={analyzing} disabled={!canAnalyze} onClick={onAnalyze}
      trailing={!completed && <Kbd>⌘↵</Kbd>}>
      {analyzing ? "Analyzing" : completed ? "Re-run" : "Analyze"}
    </Button>
  );

  if (run?.status === "failed" && !analyzing)
    return (
      <div className="space-y-4">
        <p className="flex gap-2 text-[13px] text-negative"><TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />{run.error}</p>
        {action}
      </div>
    );

  if (!completed)
    return analyzing ? (
      <div className="space-y-4 py-2">
        <div className="shimmer h-10 w-28 rounded-lg" />
        <div className="shimmer h-3.5 w-3/4 rounded-full" />
        <p className="text-[13px] text-faint">Running DeepGaze IIE on CPU…</p>
      </div>
    ) : (
      <Empty title="No analysis yet" action={action}>
        {blocker ?? "See where predicted attention lands, and whether it follows the plan."}
      </Empty>
    );

  return (
    <motion.div key={completed.id} initial={{ opacity: 0, y: 8, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}>
      {/* One number, one sentence. */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="tabular text-[44px] leading-none font-semibold tracking-tight">{relative(campaign!.weighted_lift)}</div>
          <p className="mt-2 text-[13px] text-faint">priority lift</p>
        </div>
        {action}
      </div>
      <p className="mt-5 text-[15px] leading-relaxed text-muted">
        <span className={cx("me-2 inline-block size-1.5 translate-y-[-2px] rounded-full", campaign!.aligned ? "bg-positive" : "bg-amber-500")} />
        {campaign!.aligned ? (
          <><span className="text-foreground">{leader?.label}</span> leads, as the plan intends.</>
        ) : (
          <><span className="text-foreground">{leader?.label}</span> leads, but the plan wants <span className="text-foreground">{planned?.label}</span>.</>
        )}
      </p>

      <ul className="mt-8 space-y-4">
        {targets.map((t, i) => (
          <li key={t.id} title={`${percent(t.area_share)} of the image · ${relative(t.relative_attention)} its area share`}>
            <div className="flex items-baseline gap-2 text-[14px]">
              <span className={t.id === planned?.id ? "font-medium" : "text-muted"}>{t.label}</span>
              {t.id === planned?.id && <span className="text-[11px] text-faint">top priority</span>}
              <span className="tabular ms-auto">{percent(t.attention_share)}</span>
            </div>
            <div className="mt-1.5 h-1 rounded-full bg-subtle">
              <motion.div className="h-full rounded-full" style={{ background: `var(--role-${t.role})` }}
                initial={{ width: 0 }} animate={{ width: `${(t.attention_share / max) * 100}%` }}
                transition={{ duration: 0.6, delay: i * 0.05, ease: [0.23, 1, 0.32, 1] }} />
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-8 border-t border-border pt-4">
        <Toggle open={details} onClick={() => setDetails(!details)}>Details</Toggle>
        <Disclosure open={details}>
          <dl className="mt-4 space-y-2 text-[13px]">
            {[
              ["Priority share", percent(campaign!.weighted_share)],
              ["Attention on targets", percent(completed.metrics!.attention_share)],
              ["Targets' share of pixels", percent(completed.metrics!.area_share)],
              ["Competing regions", completed.competing_regions?.length
                ? completed.competing_regions.map((r) => percent(r.attention_share)).join(" · ") : "None"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4"><dt className="text-faint">{k}</dt><dd className="tabular">{v}</dd></div>
            ))}
          </dl>
          {targets.length > 0 && (
            <ul className="mt-4 space-y-1.5 text-[12.5px]">
              {targets.map((t) => (
                <li key={t.id} className="flex items-center gap-2 text-faint">
                  <RoleDot role={t.role} className="size-1.5" />
                  <span className="text-muted">{t.label}</span>
                  <span className="ms-auto tabular">weight {t.weight} · {relative(t.relative_attention)} per pixel</span>
                </li>
              ))}
            </ul>
          )}
          {history.length > 1 && (
            <ul className="mt-4 space-y-0.5">
              {history.map((h) => (
                <li key={h.id}>
                  <button onClick={() => onPickRun(h.id)}
                    className={cx("focus-ring flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[12.5px]",
                      h.id === run?.id ? "text-foreground" : "text-faint hover:text-muted")}>
                    {ago(h.created_at)} · {h.campaign?.objective ?? h.status}
                    {h.campaign && <span className="tabular ms-auto">{relative(h.campaign.weighted_lift)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 font-mono text-[10.5px] text-faint">
            {completed.model?.model} · {completed.cached ? "cached" : `${completed.seconds?.toFixed(1)}s`} · {completed.model?.source_commit?.slice(0, 7)}
          </p>
        </Disclosure>
      </div>
    </motion.div>
  );
}

export { Disclosure, Toggle };
