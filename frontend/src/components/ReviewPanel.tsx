import { FlaskConical, KeyRound, Sparkles } from "lucide-react";
import { Button, Empty, RoleDot, cx } from "./ui";
import { ago } from "../lib/format";
import type { Review, SuggestedExperiment, Target } from "../types";

export function ReviewPanel({
  configured,
  model,
  review,
  targets,
  canReview,
  blocker,
  reviewing,
  runningLabel,
  onReview,
  onRunSuggestion,
}: {
  configured: boolean;
  model?: string;
  review?: Review;
  targets: Target[];
  canReview: boolean;
  blocker?: string;
  reviewing: boolean;
  runningLabel?: string;
  onReview: () => void;
  onRunSuggestion: (suggestion: SuggestedExperiment, reviewId: string) => void;
}) {
  if (!configured)
    return (
      <div className="rounded-[14px] bg-subtle">
        <Empty icon={<KeyRound className="size-4" strokeWidth={1.75} />} title="Creative review is off">
          A LangChain chain sends the ad and its measured attention to Claude, which proposes experiments Veyo can
          test. Set <code className="font-mono text-[12px] text-muted">ANTHROPIC_API_KEY</code> on the server to turn it on.
        </Empty>
      </div>
    );
  const byId = new Map(targets.map((t) => [t.id, t]));
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-faint">{blocker ?? `Claude reads the ad and these numbers, then proposes testable edits.`}</p>
        <Button variant="primary" size="sm" icon={<Sparkles className="size-3.5" strokeWidth={1.75} />}
          loading={reviewing} disabled={!canReview} onClick={onReview}>
          {review ? "Review again" : "Review"}
        </Button>
      </div>
      {reviewing && !review && (
        <div className="space-y-2">
          {[80, 95, 70].map((w) => <div key={w} className="shimmer h-3.5 rounded-full" style={{ width: `${w}%` }} />)}
        </div>
      )}
      {review && (
        <div className="space-y-4">
          <div>
            <p className="text-[15px] leading-snug font-medium tracking-tight">{review.brief.headline}</p>
            <ul className="mt-3 space-y-2">
              {review.brief.observations.map((o, i) => (
                <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-muted">
                  <span className="tabular mt-0.5 font-mono text-[10.5px] text-faint">{String(i + 1).padStart(2, "0")}</span>
                  {o}
                </li>
              ))}
            </ul>
          </div>
          {review.brief.experiments.length > 0 && (
            <div>
              <span className="eyebrow">Suggested experiments</span>
              <ul className="mt-2 space-y-2">
                {review.brief.experiments.map((s) => {
                  const target = byId.get(s.target_id);
                  const changes = (["brightness", "contrast", "saturation", "sharpness"] as const)
                    .filter((k) => Math.abs(s[k] - 1) > 0.001)
                    .map((k) => `${k} ${s[k].toFixed(2)}×`).join(" · ");
                  return (
                    <li key={s.label + s.target_id} className="rounded-[14px] bg-subtle p-3">
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[13.5px] font-medium">
                            {target && <RoleDot role={target.role} />}
                            {s.label}
                          </div>
                          <p className="mt-0.5 font-mono text-[10.5px] text-faint">{changes} · in {target?.label ?? s.target_id}</p>
                        </div>
                        <Button size="sm" icon={<FlaskConical className="size-3.5" strokeWidth={1.75} />}
                          disabled={!!runningLabel || !target} loading={runningLabel === s.label}
                          onClick={() => onRunSuggestion(s, review.id)}>
                          Test
                        </Button>
                      </div>
                      <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{s.hypothesis}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <p className={cx("font-mono text-[10.5px] text-faint")}>
            {review.model} via LangChain · {ago(review.created_at)} · suggestions are hypotheses until measured
          </p>
        </div>
      )}
      {!review && !reviewing && (
        <div className="rounded-[14px] bg-subtle">
          <Empty icon={<Sparkles className="size-4" strokeWidth={1.75} />} title="No review yet">
            Review the latest analysis of this variant{model ? ` with ${model}` : ""}.
          </Empty>
        </div>
      )}
    </div>
  );
}
