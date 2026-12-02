import { useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { Button, Empty, cx } from "./ui";
import { Disclosure } from "./AttentionPanel";
import { pp, ago } from "../lib/format";
import type { Adjustment, Experiment, Target } from "../types";

const SLIDERS: { key: keyof Omit<Adjustment, "label" | "target_id">; label: string; min: number; max: number }[] = [
  { key: "brightness", label: "Brightness", min: 0.65, max: 1.35 },
  { key: "contrast", label: "Contrast", min: 0.65, max: 1.5 },
  { key: "saturation", label: "Saturation", min: 0, max: 1.5 },
  { key: "sharpness", label: "Sharpness", min: 0, max: 2 },
];
const NEUTRAL = { brightness: 1, contrast: 1, saturation: 1, sharpness: 1 };
const tone = (v: number) => (v > 0.05 ? "text-positive" : v < -0.05 ? "text-negative" : "text-faint");

function ExperimentRow({ experiment, targets, onOpenVariant }: {
  experiment: Experiment; targets: Target[]; onOpenVariant: (id: string) => void;
}) {
  const result = experiment.result;
  const target = targets.find((t) => t.id === experiment.adjustment.target_id);
  const edited = result?.targets.find((t) => t.label === target?.label && t.role === target?.role);
  const delta = result?.campaign.delta_pp ?? 0;
  return (
    <li className="py-4 first:pt-0">
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate text-[14px]">{experiment.adjustment.label}</span>
        {result && (
          <span className={cx("tabular text-[14px] font-medium", tone(delta))}>
            {pp(delta, Math.abs(delta) < 0.1 ? 2 : 1)}
          </span>
        )}
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-faint">
        {experiment.origin === "review" && <Sparkles className="size-3" strokeWidth={2} />}
        {experiment.status === "failed" ? (
          <span className="text-negative">{experiment.error}</span>
        ) : edited ? (
          <>{edited.label} <span className={tone(edited.delta_pp)}>{pp(edited.delta_pp, 2)}</span> · {ago(experiment.created_at)}</>
        ) : (
          ago(experiment.created_at)
        )}
        {experiment.revised_asset_id && result && (
          <button className="focus-ring ms-auto rounded hover:text-foreground" onClick={() => onOpenVariant(experiment.revised_asset_id!)}>
            View
          </button>
        )}
      </p>
    </li>
  );
}

export function ExperimentsPanel({
  targets,
  experiments,
  canRun,
  blocker,
  running,
  onRun,
  onOpenVariant,
}: {
  targets: Target[];
  experiments: Experiment[];
  canRun: boolean;
  blocker?: string;
  running: boolean;
  onRun: (adjustment: Adjustment, hypothesis: string) => void;
  onOpenVariant: (id: string) => void;
}) {
  const [open, setOpen] = useState(experiments.length === 0);
  const [targetId, setTargetId] = useState<string>(targets[0]?.id ?? "");
  const [values, setValues] = useState(NEUTRAL);
  const [hypothesis, setHypothesis] = useState("");
  const target = targets.find((t) => t.id === targetId);
  const changed = SLIDERS.filter((s) => Math.abs(values[s.key] - 1) > 0.001);
  const label = target
    ? `${changed.map((s) => (values[s.key] > 1 ? "More " : "Less ") + s.label.toLowerCase()).join(", ") || "Adjusted"} · ${target.label}`
    : "Controlled adjustment";

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-faint">Change one element. Measure every element.</p>
        {!open && (
          <Button size="sm" variant="ghost" icon={<Plus className="size-3.5" strokeWidth={2} />} onClick={() => setOpen(true)}>
            New
          </Button>
        )}
      </div>

      <Disclosure open={open}>
        <div className="space-y-4 pt-5">
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)} aria-label="Element to adjust"
            className="focus-ring h-8 w-full rounded-[10px] border border-border bg-surface px-2.5 text-[13px]">
            {targets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          {SLIDERS.map((s) => (
            <label key={s.key} className="flex items-center gap-3 text-[13px]">
              <span className="w-20 text-faint">{s.label}</span>
              <input type="range" min={s.min} max={s.max} step={0.01} value={values[s.key]}
                onChange={(e) => setValues({ ...values, [s.key]: Number(e.target.value) })} className="h-1 flex-1" />
              <span className={cx("tabular w-10 text-right text-[12px]", Math.abs(values[s.key] - 1) > 0.001 ? "text-foreground" : "text-faint")}>
                {values[s.key].toFixed(2)}
              </span>
            </label>
          ))}
          <input value={hypothesis} onChange={(e) => setHypothesis(e.target.value)} maxLength={400}
            placeholder="Hypothesis (optional)"
            className="focus-ring h-8 w-full rounded-[10px] border border-border bg-surface px-2.5 text-[13px] placeholder:text-faint/70" />
          <div className="flex items-center justify-end gap-2">
            {experiments.length > 0 && <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>}
            <Button variant="primary" size="sm" disabled={!canRun || !changed.length || !target} loading={running}
              title={blocker} onClick={() => onRun({ label: label.slice(0, 100), ...values, target_id: targetId }, hypothesis)}>
              {running ? "Measuring" : "Run"}
            </Button>
          </div>
          {blocker && <p className="text-right text-xs text-faint">{blocker}</p>}
        </div>
      </Disclosure>

      {experiments.length === 0 ? (
        !open && <Empty title="No experiments yet" />
      ) : (
        <ul className="mt-6 divide-y divide-border">
          {experiments.map((e) => <ExperimentRow key={e.id} experiment={e} targets={targets} onOpenVariant={onOpenVariant} />)}
        </ul>
      )}
    </div>
  );
}
