import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, ArrowLeft, Download, GitCompareArrows, ImagePlus } from "lucide-react";
import { Canvas, type Layer } from "../components/Canvas";
import { TargetsPanel } from "../components/TargetsPanel";
import { AttentionPanel, CampaignPlan } from "../components/AttentionPanel";
import { ExperimentsPanel } from "../components/ExperimentsPanel";
import { ReviewPanel } from "../components/ReviewPanel";
import { PrivateImage } from "../components/PrivateImage";
import { useToast } from "../components/Toast";
import { Button, Empty, IconButton, Item, Segmented, SlashTabs, Stagger, cx } from "../components/ui";
import { api, download } from "../lib/api";
import { DEMO } from "../lib/demo";
import { targetBoundsError } from "../lib/geometry";
import type { Box, Project, Target } from "../types";

type Tab = "targets" | "attention" | "experiments" | "review";

function nextTargetId(targets: Target[]) {
  let n = targets.length + 1;
  while (targets.some((t) => t.id === `target-${n}`)) n++;
  return `target-${n}`;
}

export function Campaign() {
  const { projectId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const client = useQueryClient();
  const toast = useToast();
  const project = useQuery({ queryKey: ["project", projectId], queryFn: () => api.project(projectId) });
  const health = useQuery({ queryKey: ["health"], queryFn: api.health, staleTime: 60_000 });

  const data = project.data;
  const asset = data?.assets.find((a) => a.id === params.get("v")) ?? data?.assets[0];
  const [tab, setTab] = useState<Tab>("attention");
  const [layer, setLayer] = useState<Layer>("overlay");
  const [opacity, setOpacity] = useState(0.85);
  const [showTargets, setShowTargets] = useState(true);
  const [showCompeting, setShowCompeting] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [draft, setDraft] = useState<{ assetId: string; targets: Target[] }>();
  const [pickedRun, setPickedRun] = useState<string>();
  const upload = useRef<HTMLInputElement>(null);

  const targets = draft && draft.assetId === asset?.id ? draft.targets : (asset?.targets ?? []);
  const dirty = !!asset && JSON.stringify(targets) !== JSON.stringify(asset.targets);
  const boundsError = asset ? targetBoundsError(targets, asset.width, asset.height) : undefined;
  const history = useMemo(() => data?.runs.filter((r) => r.asset_id === asset?.id) ?? [], [data, asset]);
  const run = history.find((r) => r.id === pickedRun) ?? history[0];
  const review = data?.reviews.find((r) => history.some((h) => h.id === r.run_id));

  // First visit to an unannotated upload: open on Targets.
  useEffect(() => {
    if (asset && !asset.confirmed) setTab("targets");
  }, [asset?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = (next?: Project) => {
    if (next) client.setQueryData(["project", projectId], next);
    client.invalidateQueries({ queryKey: ["project", projectId] });
    client.invalidateQueries({ queryKey: ["projects"] });
  };
  const fail = (error: Error) => toast(error.message, true);
  const selectVariant = (id: string) => {
    setParams({ v: id }, { replace: true });
    setPickedRun(undefined);
    setSelected(undefined);
    setDrawing(false);
  };

  const save = useMutation({
    mutationFn: () => api.targets(asset!.id, targets.map((t) => ({ ...t, label: t.label.trim() }))),
    onSuccess: () => {
      setDraft(undefined);
      refresh();
      toast("Targets saved.");
    },
    onError: fail,
  });
  const analyze = useMutation({
    mutationFn: () => api.analyze(asset!.id),
    onSuccess: (r) => {
      setPickedRun(r.id);
      setLayer("overlay");
      refresh();
    },
    onError: (e: Error) => {
      refresh();
      fail(e);
    },
  });
  const plan = useMutation({
    mutationFn: (p: Project["campaign"]) => api.campaign(projectId, p),
    onSuccess: () => refresh(),
    onError: fail,
  });
  const experiment = useMutation({
    mutationFn: (v: { adjustment: Parameters<typeof api.experiment>[1]; hypothesis?: string; reviewId?: string }) =>
      api.experiment(asset!.id, v.adjustment, v.hypothesis, v.reviewId),
    onSuccess: (e) => {
      refresh();
      setTab("experiments");
      toast(`Experiment measured: ${e.result ? (e.result.campaign.delta_pp >= 0 ? "+" : "") + e.result.campaign.delta_pp.toFixed(2) + " pp priority share" : "done"}.`);
    },
    onError: (e: Error) => {
      refresh();
      fail(e);
    },
  });
  const reviewRun = useMutation({
    mutationFn: () => api.review(run!.id),
    onSuccess: () => refresh(),
    onError: fail,
  });
  const addVariant = useMutation({
    mutationFn: (file: File) => api.upload(projectId, file, `Variant ${(data?.assets.length ?? 0) + 1}`, asset!.id),
    onSuccess: (a) => {
      refresh();
      selectVariant(a.id);
      setTab("targets");
      toast("Variant uploaded. Mark its targets to analyze it.");
    },
    onError: fail,
  });
  const archive = useMutation({
    mutationFn: () => api.update(projectId, { archived: !data?.archived }),
    onSuccess: () => refresh(),
    onError: fail,
  });

  const busy = analyze.isPending || experiment.isPending;
  const analyzeBlocker = DEMO ? "Read-only demo — run Veyo locally to analyze." : !asset?.targets.length || !asset.confirmed
    ? "Save targets on this variant first."
    : dirty ? "Save your target changes first." : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      if (e.key.toLowerCase() === "d" && !e.metaKey && !e.ctrlKey) {
        setTab("targets");
        setShowTargets(true);
        setDrawing((d) => !d);
      }
      if (e.key === "Escape") setDrawing(false);
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !analyzeBlocker && !busy) analyze.mutate();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (project.isLoading)
    return (
      <main className="mx-auto max-w-[1320px] px-5 pt-10 sm:px-8">
        <div className="shimmer h-8 w-72 rounded-full" />
        <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="shimmer h-[70vh] rounded-[22px]" />
          <div className="shimmer h-[70vh] rounded-[22px]" />
        </div>
      </main>
    );
  if (!data || !asset)
    return (
      <main className="mx-auto max-w-xl px-5 pt-24">
        <Empty title="Campaign not found" action={<Link to="/"><Button>Back to campaigns</Button></Link>}>
          {(project.error as Error)?.message ?? "It may belong to another workspace key."}
        </Empty>
      </main>
    );

  const completedRuns = data.runs.filter((r) => r.status === "completed");
  const onDraw = (box: Box) => {
    if (targets.length >= 8) return toast("Up to 8 targets per variant.", true);
    const id = nextTargetId(targets);
    setDraft({ assetId: asset.id, targets: [...targets, { id, label: `Element ${targets.length + 1}`, role: "product", box, priority: 1 }] });
    setSelected(id);
    setDrawing(false);
  };

  return (
    <main className="mx-auto max-w-[1320px] px-5 pt-8 pb-20 sm:px-8">
      <Stagger>
        <Item className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1">
            <Link to="/" className="focus-ring eyebrow inline-flex items-center gap-1 rounded hover:text-muted">
              <ArrowLeft className="size-3" strokeWidth={2.25} /> Campaigns
              <span className="text-faint/40">/</span>
              {data.brand ?? "Upload"}
              <span className="text-faint/40">/</span>
              {data.campaign.objective}
            </Link>
            <h1 className="mt-2 truncate text-[28px] leading-tight font-semibold tracking-tight">{data.name}</h1>
            {data.source && (
              <p className="mt-1 text-xs text-faint">
                {data.source.credit} ·{" "}
                <a className="underline decoration-border underline-offset-2 hover:text-muted" href={data.source.source} target="_blank" rel="noreferrer">
                  source
                </a>{" "}
                · {data.source.license}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Link to={`/campaign/${projectId}/compare`} tabIndex={completedRuns.length < 2 ? -1 : undefined}>
              <Button icon={<GitCompareArrows className="size-4" strokeWidth={1.75} />} disabled={completedRuns.length < 2}>
                Compare
              </Button>
            </Link>
            {!DEMO && (
              <Button icon={<ImagePlus className="size-4" strokeWidth={1.75} />} loading={addVariant.isPending} onClick={() => upload.current?.click()}>
                Add variant
              </Button>
            )}
            <input ref={upload} type="file" accept="image/png,image/jpeg" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) addVariant.mutate(f); e.target.value = ""; }} />
            {!DEMO && <>
            <IconButton label="Export campaign" onClick={() => download(`/projects/${projectId}/export`, "veyo-campaign.zip").catch(fail)}>
              <Download className="size-4" strokeWidth={1.75} />
            </IconButton>
            <IconButton label={data.archived ? "Restore campaign" : "Archive campaign"} onClick={() => archive.mutate()}>
              {data.archived ? <ArchiveRestore className="size-4" strokeWidth={1.75} /> : <Archive className="size-4" strokeWidth={1.75} />}
            </IconButton>
            </>}
          </div>
        </Item>

        <Item className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
          <section className="card rounded-[22px] p-2" aria-label="Creative">
            <div className="flex flex-wrap items-center gap-2 px-2 pt-1 pb-3">
              <Segmented id="layer" value={layer} onChange={setLayer}
                options={[{ key: "creative", label: "Creative" }, { key: "overlay", label: "Overlay" }, { key: "heatmap", label: "Heatmap" }]} />
              {layer !== "creative" && (
                <label className="flex items-center gap-2 text-xs text-faint">
                  <span className="sr-only">Heatmap opacity</span>
                  <input type="range" min={0.2} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-20" />
                </label>
              )}
              <div className="ms-auto flex gap-1">
                {[
                  { on: showTargets, set: setShowTargets, label: "Targets" },
                  { on: showCompeting, set: setShowCompeting, label: "Competing" },
                ].map((t) => (
                  <button key={t.label} onClick={() => t.set(!t.on)} aria-pressed={t.on}
                    className={cx("pressable focus-ring h-7 rounded-full px-3 text-[12px] font-medium",
                      t.on ? "bg-foreground text-background" : "text-faint hover:bg-subtle hover:text-muted")}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <Canvas asset={asset} targets={targets} run={run} layer={layer} opacity={opacity} selected={selected}
              onSelect={(id) => { setSelected(id); if (tab !== "targets" && tab !== "attention") setTab("targets"); }}
              onDraw={onDraw} drawing={drawing} showTargets={showTargets} showCompeting={showCompeting} analyzing={busy} />
            <div className="mt-2 flex gap-2 overflow-x-auto p-1" role="listbox" aria-label="Variants">
              {data.assets.map((a) => {
                const analyzed = data.runs.some((r) => r.asset_id === a.id && r.status === "completed");
                return (
                  <button key={a.id} role="option" aria-selected={a.id === asset.id} onClick={() => selectVariant(a.id)}
                    className={cx("pressable focus-ring flex shrink-0 items-center gap-2 rounded-[12px] p-1 pe-3 text-left",
                      a.id === asset.id ? "bg-subtle shadow-[inset_0_0_0_1px_var(--border-color)]" : "hover:bg-subtle/60")}>
                    <PrivateImage path={`/assets/${a.id}/image`} alt="" className="content-image h-11 w-9 rounded-[8px] object-cover" />
                    <span>
                      <span className="block max-w-36 truncate text-[12.5px] font-medium">{a.label}</span>
                      <span className="flex items-center gap-1 text-[11px] text-faint">
                        <span className={cx("size-1.5 rounded-full", analyzed ? "bg-positive" : a.confirmed ? "bg-amber-500" : "bg-line")} />
                        {analyzed ? "Analyzed" : a.confirmed ? "Ready" : "Needs targets"}
                        {a.provenance.kind === "controlled-adjustment" && " · edit"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="card rounded-[22px] p-6 lg:sticky lg:top-20" aria-label="Inspector">
            <CampaignPlan campaign={data.campaign} saving={plan.isPending} onSave={(p) => plan.mutate(p)} />
            <SlashTabs id="inspector" className="mt-6 mb-7" value={tab} onChange={setTab}
              tabs={[
                { key: "attention", label: "Attention" },
                { key: "targets", label: "Targets" },
                { key: "experiments", label: "Experiments" },
                { key: "review", label: "Review" },
              ]} />
            {tab === "targets" && (
              <TargetsPanel targets={targets} selected={selected} onSelect={setSelected}
                onChange={(t) => setDraft({ assetId: asset.id, targets: t })}
                drawing={drawing} onToggleDraw={() => { setDrawing(!drawing); setShowTargets(true); }}
                dirty={dirty} confirmed={asset.confirmed} error={targets.length ? boundsError : undefined}
                saving={save.isPending} onSave={() => save.mutate()} />
            )}
            {tab === "attention" && (
              <AttentionPanel run={run} history={history} canAnalyze={!analyzeBlocker && !busy} blocker={analyzeBlocker}
                analyzing={analyze.isPending} onAnalyze={() => analyze.mutate()} onPickRun={setPickedRun} />
            )}
            {tab === "experiments" && (
              <ExperimentsPanel key={asset.id} targets={asset.targets} experiments={data.experiments}
                canRun={!analyzeBlocker && !busy} blocker={analyzeBlocker} running={experiment.isPending}
                onRun={(adjustment, hypothesis) => experiment.mutate({ adjustment, hypothesis })}
                onOpenVariant={selectVariant} />
            )}
            {tab === "review" && (
              <ReviewPanel configured={!!health.data?.reviewer.configured} model={health.data?.reviewer.model}
                review={review} targets={asset.targets}
                canReview={run?.status === "completed" && !reviewRun.isPending}
                blocker={run?.status === "completed" ? undefined : "Analyze this variant first."}
                reviewing={reviewRun.isPending}
                runningLabel={experiment.isPending ? experiment.variables?.adjustment.label : undefined}
                onReview={() => reviewRun.mutate()}
                onRunSuggestion={(s, reviewId) => experiment.mutate({
                  adjustment: { label: s.label, brightness: s.brightness, contrast: s.contrast, saturation: s.saturation, sharpness: s.sharpness, target_id: s.target_id },
                  hypothesis: s.hypothesis, reviewId })} />
            )}
          </aside>
        </Item>
      </Stagger>
    </main>
  );
}
