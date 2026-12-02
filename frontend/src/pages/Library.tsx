import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Plus, Sparkles } from "lucide-react";
import { DEMO, REPO_URL } from "../lib/demo";
import { CampaignCard, SampleCard } from "../components/CampaignCard";
import { NewCampaignDialog } from "../components/NewCampaignDialog";
import { Button, Empty, Item, SlashTabs, Stagger } from "../components/ui";
import { useToast } from "../components/Toast";
import { api } from "../lib/api";

type View = "campaigns" | "examples" | "archived";

/** Three real ads fanned like jmo's inline avatar cluster. */
function AdCluster({ images }: { images: string[] }) {
  return (
    <span className="relative mx-1 inline-flex translate-y-[0.12em] align-baseline">
      {images.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          className="content-image h-[1.15em] w-[0.92em] rounded-[6px] object-cover shadow-[0_0_0_2px_var(--background)] transition-transform duration-200 hover:-translate-y-0.5"
          style={{ marginInlineStart: i ? "-0.32em" : 0, rotate: `${(i - 1) * 7}deg` }}
        />
      ))}
    </span>
  );
}

export function Library() {
  const projects = useQuery({ queryKey: ["projects"], queryFn: api.projects });
  const samples = useQuery({ queryKey: ["samples"], queryFn: api.samples, staleTime: Infinity });
  const [view, setView] = useState<View>("campaigns");
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const client = useQueryClient();
  const openSample = useMutation({
    mutationFn: api.sample,
    onSuccess: (project) => {
      client.invalidateQueries({ queryKey: ["projects"] });
      navigate(`/campaign/${project.id}`);
    },
    onError: (error: Error) => toast(error.message, true),
  });

  const active = (projects.data ?? []).filter((p) => !p.archived);
  const archived = (projects.data ?? []).filter((p) => p.archived);
  const available = (samples.data ?? []).filter((s) => s.available);
  const cluster = available.slice(0, 3).map((s) => s.image);
  const firstNike = available.find((s) => s.brand === "Nike");
  const list = view === "archived" ? archived : active;

  return (
    <main className="mx-auto max-w-[1080px] px-5 pt-14 pb-24 sm:px-8">
      <Stagger className="max-w-2xl space-y-5">
        <Item>
          <h1 className="text-3xl leading-snug tracking-tight sm:text-[40px] sm:leading-[1.2]">
            See what an ad{cluster.length === 3 && <AdCluster images={cluster} />} makes people{" "}
            <strong className="font-semibold">look at</strong>
            <span className="text-faint">, before you change it.</span>
          </h1>
        </Item>
        <Item>
          <p className="text-lg leading-relaxed text-foreground/80">
            Veyo runs <strong className="font-semibold">DeepGaze IIE</strong> over a creative, scores the elements your
            campaign prioritizes, and measures each controlled edit against the original.
          </p>
        </Item>
        <Item className="flex flex-wrap items-center gap-2 pt-1">
          {DEMO ? (
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              <Button variant="primary" trailing={<ArrowUpRight className="size-4" strokeWidth={2} />}>Run it locally</Button>
            </a>
          ) : (
            <Button variant="primary" icon={<Plus className="size-4" strokeWidth={2} />} onClick={() => setCreating(true)}>
              New campaign
            </Button>
          )}
          {firstNike && (
            <Button
              icon={<Sparkles className="size-4" strokeWidth={1.75} />}
              loading={openSample.isPending && openSample.variables === firstNike.id}
              onClick={() => openSample.mutate(firstNike.id)}
            >
              {DEMO ? "Open the Nike ad" : "Try a Nike ad"}
            </Button>
          )}
          {DEMO && <span className="ms-1 text-[13px] text-faint">Recorded demo · real model output · read-only</span>}
        </Item>
      </Stagger>

      <hr className="mt-12 mb-8 border-border" />

      <SlashTabs
        id="library"
        value={view}
        onChange={setView}
        tabs={[
          { key: "campaigns", label: "Campaigns", count: active.length },
          { key: "examples", label: "Real ads", count: samples.data?.length },
          { key: "archived", label: "Archived", count: archived.length },
        ]}
      />

      <div className="mt-6">
        {view === "examples" ? (
          <>
            <p className="mb-5 max-w-2xl text-[13px] leading-relaxed text-faint">
              {DEMO
                ? "Public-domain Nike and Coca-Cola print ads with their elements marked. Every heatmap and experiment here is a recorded DeepGaze IIE result."
                : "Real campaigns with their elements already marked: Nike's 2025 “Why Do It?” stills from Nike's newsroom, plus public-domain Nike and Coca-Cola print ads. Opening one copies it into your workspace; the model runs live."}
            </p>
            <Stagger className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" key="examples">
              {(samples.data ?? []).map((sample) => (
                <Item key={sample.id}>
                  <SampleCard
                    sample={sample}
                    busy={openSample.isPending && openSample.variables === sample.id}
                    onOpen={() => openSample.mutate(sample.id)}
                  />
                </Item>
              ))}
            </Stagger>
          </>
        ) : projects.isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="shimmer aspect-[4/5] rounded-[22px]" />
            ))}
          </div>
        ) : projects.isError ? (
          <Empty title="Couldn't reach Veyo">{(projects.error as Error).message}</Empty>
        ) : list.length === 0 ? (
          <div className="card rounded-[22px]">
            {view === "archived" ? (
              <Empty title="Nothing archived">Archived campaigns stay here with their analyses intact.</Empty>
            ) : (
              <Empty
                icon={<Sparkles className="size-4" strokeWidth={1.75} />}
                title="No campaigns yet"
                action={
                  <div className="flex gap-2">
                    <Button variant="primary" onClick={() => setCreating(true)}>
                      Upload a creative
                    </Button>
                    <Button onClick={() => setView("examples")}>Browse real ads</Button>
                  </div>
                }
              >
                Upload an ad, or start from a real Nike or Coca-Cola campaign with its elements already marked.
              </Empty>
            )}
          </div>
        ) : (
          <Stagger className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" key={view}>
            {list.map((project) => (
              <Item key={project.id}>
                <CampaignCard project={project} />
              </Item>
            ))}
          </Stagger>
        )}
      </div>
      {creating && <NewCampaignDialog onClose={() => setCreating(false)} />}
    </main>
  );
}
