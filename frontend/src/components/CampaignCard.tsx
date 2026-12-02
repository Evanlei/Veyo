import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Download } from "lucide-react";
import { PrivateImage } from "./PrivateImage";
import { Chip, cx } from "./ui";
import { relative, date } from "../lib/format";
import type { ProjectSummary, Sample } from "../types";

const cardShell =
  "group relative block aspect-[4/5] w-full overflow-hidden rounded-[22px] card card-hover focus-ring text-left";

/** Image fades back so the text can sit on it; hover clears the scrim and shows the ad (jmo BuildCard). */
function Scrim({ hasImage }: { hasImage: boolean }) {
  return (
    <>
      <div
        className={cx(
          "absolute inset-0 bg-gradient-to-b from-surface/95 via-surface/55 to-surface/10 transition-opacity duration-300",
          hasImage && "group-hover:opacity-30",
        )}
      />
      <div className="absolute inset-0 backdrop-blur-md transition-opacity duration-300 [mask-image:linear-gradient(to_bottom,black_25%,transparent_60%)] group-hover:opacity-0" />
    </>
  );
}

export function CampaignCard({ project }: { project: ProjectSummary }) {
  const run = project.latest_run;
  return (
    <Link to={`/campaign/${project.id}`} className={cardShell}>
      {project.cover_asset && (
        <PrivateImage
          path={`/assets/${project.cover_asset.id}/image`}
          alt=""
          className="absolute inset-0 size-full object-cover opacity-55 transition-opacity duration-300 group-hover:opacity-100 dark:opacity-40"
        />
      )}
      <Scrim hasImage={!!project.cover_asset} />
      <div className="relative z-10 flex h-full flex-col justify-between p-4">
        <div className="transition-opacity duration-300 group-hover:opacity-0">
          <div className="eyebrow flex items-center gap-1.5">
            {project.brand ?? "Campaign"}
            <span className="text-faint/40">·</span>
            {project.campaign.objective}
          </div>
          <h3 className="mt-1.5 text-[17px] leading-snug font-semibold tracking-tight">{project.name}</h3>
          <p className="tabular mt-1 text-[13px] text-muted">
            {project.asset_count} variant{project.asset_count === 1 ? "" : "s"} · {project.analysis_count} analys
            {project.analysis_count === 1 ? "is" : "es"}
            {project.experiment_count > 0 && ` · ${project.experiment_count} experiment${project.experiment_count === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="flex items-end justify-between gap-2">
          <span className="rounded-md border border-border/50 bg-surface/80 px-2 py-1 text-xs text-muted backdrop-blur-sm">
            {date(project.created_at)}
          </span>
          {run?.campaign && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-foreground/10 bg-surface/80 px-2 py-1 text-[11px] text-foreground/80 backdrop-blur-sm">
              <span className="text-[10px] text-amber-500">◆</span>
              <span className="tabular">{relative(run.campaign.weighted_lift)}</span>
              <span className="text-faint">priority lift</span>
              {run.campaign.aligned && <Check className="size-3 text-positive" strokeWidth={2.25} />}
            </span>
          )}
        </div>
      </div>
      <ArrowUpRight className="absolute top-4 right-4 z-10 size-4 text-faint opacity-0 transition-opacity duration-200 group-hover:opacity-100" strokeWidth={1.75} />
    </Link>
  );
}

export function SampleCard({
  sample,
  onOpen,
  busy,
}: {
  sample: Sample;
  onOpen: () => void;
  busy: boolean;
}) {
  return (
    <button className={cx(cardShell, "disabled:cursor-not-allowed")} onClick={onOpen} disabled={!sample.available || busy}>
      {sample.available && (
        <img
          src={sample.image}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover opacity-55 transition-opacity duration-300 group-hover:opacity-100 dark:opacity-40"
        />
      )}
      <Scrim hasImage={sample.available} />
      <div className="relative z-10 flex h-full flex-col justify-between p-4">
        <div className="transition-opacity duration-300 group-hover:opacity-0">
          <div className="eyebrow">
            {sample.brand} · {sample.year}
          </div>
          <h3 className="mt-1.5 text-[17px] leading-snug font-semibold tracking-tight">{sample.name}</h3>
          <p className="mt-1 text-[13px] text-muted">
            {sample.target_count} marked elements · {sample.objective}
          </p>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <span className="rounded-md border border-border/50 bg-surface/80 px-2 py-1 text-xs text-muted backdrop-blur-sm">
            {sample.license.startsWith("Public") ? "Public domain" : "Nike press asset"}
          </span>
          {sample.available ? (
            <Chip tone="accent" className="bg-surface/80 backdrop-blur-sm">
              {busy ? "Opening…" : "Open example"}
            </Chip>
          ) : (
            <Chip className="bg-surface/80 backdrop-blur-sm">
              <Download className="size-3" strokeWidth={2} /> fetch_samples.py
            </Chip>
          )}
        </div>
      </div>
    </button>
  );
}
