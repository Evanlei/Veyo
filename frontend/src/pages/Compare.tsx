import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, TriangleAlert } from "lucide-react";
import { Canvas } from "../components/Canvas";
import { Empty, Item, RoleDot, Stagger, Stat, cx } from "../components/ui";
import { api } from "../lib/api";
import { percent, pp, relative, timestamp } from "../lib/format";
import type { Run } from "../types";

function RunPicker({ label, runs, value, onChange, names }: {
  label: string; runs: Run[]; value?: string; onChange: (id: string) => void; names: Map<string, string>;
}) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="focus-ring mt-1.5 h-9 w-full rounded-[10px] border border-border bg-surface px-2.5 text-[13px]">
        {runs.map((r) => (
          <option key={r.id} value={r.id}>
            {names.get(r.asset_id)} — {timestamp(r.created_at)} · {r.campaign?.objective}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Compare() {
  const { projectId = "" } = useParams();
  const project = useQuery({ queryKey: ["project", projectId], queryFn: () => api.project(projectId) });
  const runs = project.data?.runs.filter((r) => r.status === "completed") ?? [];
  const names = new Map(project.data?.assets.map((a) => [a.id, a.label]));
  const [before, setBefore] = useState<string>();
  const [after, setAfter] = useState<string>();
  useEffect(() => {
    if (runs.length >= 2 && !before && !after) {
      const original = project.data!.assets[0].id;
      const base = runs.find((r) => r.asset_id === original) ?? runs[runs.length - 1];
      setBefore(base.id);
      setAfter(runs.find((r) => r.asset_id !== base.asset_id)?.id ?? runs.find((r) => r.id !== base.id)!.id);
    }
  }, [runs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const comparison = useQuery({
    queryKey: ["compare", before, after],
    queryFn: () => api.compare(before!, after!),
    enabled: !!before && !!after && before !== after,
    retry: false,
  });
  const assetFor = (run?: Run) => project.data?.assets.find((a) => a.id === run?.asset_id);
  const c = comparison.data;

  return (
    <main className="mx-auto max-w-[1180px] px-5 pt-8 pb-20 sm:px-8">
      <Stagger>
        <Item>
          <Link to={`/campaign/${projectId}`} className="focus-ring eyebrow inline-flex items-center gap-1 rounded hover:text-muted">
            <ArrowLeft className="size-3" strokeWidth={2.25} /> {project.data?.name ?? "Campaign"}
          </Link>
          <h1 className="mt-2 text-[28px] font-semibold tracking-tight">Compare variants</h1>
          <p className="mt-1 max-w-2xl text-[13.5px] text-faint">
            Elements are matched by label and role. Changes are percentage points of predicted attention — positive and
            negative changes both stay visible.
          </p>
        </Item>
        {runs.length < 2 ? (
          <Item className="card mt-8 rounded-[22px]">
            <Empty title="Two analyses needed">Analyze at least two variants, or run an experiment, to compare them.</Empty>
          </Item>
        ) : (
          <>
            <Item className="mt-6 grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <RunPicker label="Before" runs={runs} value={before} onChange={setBefore} names={names} />
              <ArrowRight className="mb-2.5 hidden size-4 text-faint sm:block" strokeWidth={1.75} />
              <RunPicker label="After" runs={runs} value={after} onChange={setAfter} names={names} />
            </Item>
            {comparison.isError && (
              <Item className="mt-4 flex items-center gap-2 rounded-[14px] bg-negative/5 p-3 text-[13px] text-negative">
                <TriangleAlert className="size-4" strokeWidth={1.75} /> {(comparison.error as Error).message}
              </Item>
            )}
            {c && (
              <>
                <Item className="mt-6 grid gap-3 md:grid-cols-2">
                  {[c.before, c.after].map((r, i) => {
                    const a = assetFor(r);
                    return a ? (
                      <figure key={r.id} className="card rounded-[22px] p-2">
                        <Canvas asset={a} targets={r.targets} run={r} layer="overlay" opacity={0.85} showTargets showCompeting={false} maxHeight="60dvh" />
                        <figcaption className="flex items-center justify-between px-2 pt-2.5 pb-1 text-[12.5px]">
                          <span className="font-medium">{i === 0 ? "Before" : "After"} · {a.label}</span>
                          <span className="tabular text-faint">lift {relative(r.campaign!.weighted_lift)}</span>
                        </figcaption>
                      </figure>
                    ) : null;
                  })}
                </Item>
                <Item className="card mt-3 rounded-[22px] p-5">
                  <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <Stat label="Priority share" value={pp(c.campaign.delta_pp, 2)} tone={c.campaign.delta_pp >= 0 ? "positive" : "negative"}
                      hint={`${percent(c.campaign.before)} → ${percent(c.campaign.after)}`} />
                    <Stat label="Priority lift" value={relative(c.campaign.lift_after)} hint={`was ${relative(c.campaign.lift_before)}`} />
                    <Stat label="Elements matched" value={c.targets.length} hint="by label and role" />
                    <Stat label="Plan" value={c.campaign.same_plan ? "Same" : "Changed"} hint={c.campaign.same_plan ? "same weights" : "weights differ between runs"} />
                  </dl>
                  <table className="mt-6 w-full text-[13px]">
                    <thead>
                      <tr className="text-left">
                        {["Element", "Before", "After", "Change", "Relative"].map((h, i) => (
                          <th key={h} className={cx("eyebrow pb-2 font-semibold", i > 0 && "text-right")}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {c.targets.map((t) => (
                        <tr key={t.label + t.role} className="border-t border-border">
                          <td className="py-2.5"><span className="flex items-center gap-2"><RoleDot role={t.role} />{t.label}</span></td>
                          <td className="tabular text-right text-faint">{percent(t.before.attention_share)}</td>
                          <td className="tabular text-right">{percent(t.after.attention_share)}</td>
                          <td className={cx("tabular text-right font-medium", t.delta_pp > 0.05 ? "text-positive" : t.delta_pp < -0.05 ? "text-negative" : "text-faint")}>
                            {pp(t.delta_pp, 2)}
                          </td>
                          <td className="tabular text-right text-faint">{relative(t.before.relative_attention)} → {relative(t.after.relative_attention)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-4 text-xs text-faint">{c.note}{c.same_dimensions ? "" : " These variants have different dimensions."}</p>
                </Item>
              </>
            )}
          </>
        )}
      </Stagger>
    </main>
  );
}
