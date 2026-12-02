import { useState } from "react";
import { FlaskConical, RotateCcw, Sparkles, TriangleAlert } from "lucide-react";
import { Button, Chip, Empty, RoleDot, cx } from "./ui";
import { percent, pp, relative, ago } from "../lib/format";
import type { Adjustment, Experiment, Target } from "../types";

const SLIDERS: { key: keyof Omit<Adjustment, "label" | "target_id">; label: string; min: number; max: number }[] = [
  { key: "brightness", label: "Brightness", min: 0.65, max: 1.35 },
  { key: "contrast", label: "Contrast", min: 0.65, max: 1.5 },
  { key: "saturation", label: "Saturation", min: 0, max: 1.5 },
  { key: "sharpness", label: "Sharpness", min: 0, max: 2 },
];
const NEUTRAL = { brightness: 1, contrast: 1, saturation: 1, sharpness: 1 };

export function ExperimentCard({ experiment, onOpenVariant }: { experiment: Experiment; onOpenVariant: (id: string) => void }) {
  const result = experiment.result;
  const settings = SLIDERS.filter((s) => Math.abs(experiment.adjustment[s.key] - 1) > 0.001)
    .map((s) => `${s.label.toLowerCase()} ${experiment.adjustment[s.key].toFixed(2)}×`)
    .join(", ");
  return (
    <li className="rounded-[14px] bg-subtle p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13.5px] font-medium">{experiment.adjustment.label}</span>
            {experiment.origin === "review" && (
              <Chip tone="accent"><Sparkles className="size-3" strokeWidth={2} /> Claude</Chip>
            )}
          </div>
          <p className="mt-0.5 text-xs text-faint">
            {settings || "no change"} · {ago(experiment.created_at)}
          </p>
        </div>
        {result && (
          <span className={cx("tabular text-right text-[15px] font-semibold", result.campaign.delta_pp >= 0 ? "text-positive" : "text-negative")}>
            {pp(result.campaign.delta_pp, Math.abs(result.campaign.delta_pp) < 0.1 ? 2 : 1)}
            <span className="block text-[10.5px] font-normal text-faint">priority share</span>
          </span>
        )}
      </div>
      {experiment.hypothesis && <p className="mt-2 text-[12.5px] leading-relaxed text-muted italic">“{experiment.hypothesis}”</p>}
      {experiment.status === "failed" && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-negative"><TriangleAlert className="size-3.5" strokeWidth={1.75} /> {experiment.error}</p>
      )}
      {result && (
        <>
          <ul className="mt-3 space-y-1">
            {result.targets.map((t) => (
              <li key={t.label + t.role} className="flex items-center gap-2 text-[12.5px]">
                <RoleDot role={t.role} />
                <span className="min-w-0 flex-1 truncate">{t.label}</span>
                <span className="tabular text-faint">{percent(t.before)} → {percent(t.after)}</span>
                <span className={cx("tabular w-16 text-right font-medium", t.delta_pp > 0.05 ? "text-positive" : t.delta_pp < -0.05 ? "text-negative" : "text-faint")}>
                  {pp(t.delta_pp, 2)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[11.5px] text-faint">
            <span className="tabular">
              lift {relative(result.campaign.lift_before)} → {relative(result.campaign.lift_after)} · {percent(result.changed_pixel_share)} pixels changed
            </span>
            {experiment.revised_asset_id && (
              <button className="focus-ring rounded text-accent hover:underline" onClick={() => onOpenVariant(experiment.revised_asset_id!)}>
                Open variant
              </button>
            )}
          </div>
        </>
      )}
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
  const [targetId, setTargetId] = useState<string>(targets[0]?.id ?? "");
  const [values, setValues] = useState(NEUTRAL);
  const [hypothesis, setHypothesis] = useState("");
  const target = targets.find((t) => t.id === targetId);
  const changed = SLIDERS.some((s) => Math.abs(values[s.key] - 1) > 0.001);
  const label = target
    ? `${SLIDERS.filter((s) => Math.abs(values[s.key] - 1) > 0.001).map((s) => (values[s.key] > 1 ? "More " : "Less ") + s.label.toLowerCase()).join(", ") || "Adjusted"} · ${target.label}`
    : "Controlled adjustment";
  return (
    <div className="space-y-5">
      <div className="rounded-[14px] bg-subtle p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="eyebrow ps-1">New experiment</span>
          <button className="focus-ring flex items-center gap-1 rounded text-[11.5px] text-faint hover:text-muted" onClick={() => setValues(NEUTRAL)}>
            <RotateCcw className="size-3" strokeWidth={2} /> Reset
          </button>
        </div>
        <label className="mt-3 flex items-center gap-2 ps-1 text-[12.5px]">
          <span className="w-20 text-faint">Inside</span>
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)}
            className="focus-ring h-7 flex-1 rounded-md border border-border bg-surface px-2 text-[12.5px]">
            {targets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <div className="mt-3 space-y-2.5 ps-1">
          {SLIDERS.map((s) => (
            <label key={s.key} className="flex items-center gap-2 text-[12.5px]">
              <span className="w-20 text-faint">{s.label}</span>
              <input type="range" min={s.min} max={s.max} step={0.01} value={values[s.key]}
                onChange={(e) => setValues({ ...values, [s.key]: Number(e.target.value) })} className="h-1 flex-1" />
              <span className={cx("tabular w-11 text-right font-mono text-[11.5px]", Math.abs(values[s.key] - 1) > 0.001 ? "text-foreground" : "text-faint")}>
                {values[s.key].toFixed(2)}×
              </span>
            </label>
          ))}
        </div>
        <textarea value={hypothesis} onChange={(e) => setHypothesis(e.target.value)} maxLength={400} rows={2}
          placeholder="Hypothesis — e.g. a brighter swoosh pulls attention from the quote"
          className="focus-ring mt-3 w-full resize-none rounded-[10px] border border-border bg-surface px-2.5 py-2 text-[12.5px] placeholder:text-faint/70" />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[11.5px] text-faint">{blocker ?? "Pixels outside the target stay identical."}</span>
          <Button variant="primary" size="sm" icon={<FlaskConical className="size-3.5" strokeWidth={1.75} />}
            disabled={!canRun || !changed || !target} loading={running}
            onClick={() => onRun({ label: label.slice(0, 100), ...values, target_id: targetId }, hypothesis)}>
            {running ? "Measuring" : "Run experiment"}
          </Button>
        </div>
      </div>

      {experiments.length === 0 ? (
        <Empty icon={<FlaskConical className="size-4" strokeWidth={1.75} />} title="No experiments yet">
          Each experiment analyzes the original and a revised variant with the same model and plan, then records the change.
        </Empty>
      ) : (
        <ul className="space-y-2">
          {experiments.map((e) => <ExperimentCard key={e.id} experiment={e} onOpenVariant={onOpenVariant} />)}
        </ul>
      )}
    </div>
  );
}
