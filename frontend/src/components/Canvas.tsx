import { useState, type PointerEvent } from "react";
import { ImageOff } from "lucide-react";
import { usePrivateImage } from "../hooks/usePrivateImage";
import { boxStyle, pixelBox, validBox } from "../lib/geometry";
import { percent } from "../lib/format";
import { cx } from "./ui";
import type { Asset, Box, Run, Target } from "../types";

export type Layer = "creative" | "heatmap" | "overlay";

export function Canvas({
  asset,
  targets,
  run,
  layer,
  opacity,
  selected,
  onSelect,
  onDraw,
  drawing,
  showTargets,
  showCompeting,
  analyzing,
  maxHeight = "calc(100dvh - 300px)",
}: {
  asset: Asset;
  targets: Target[];
  run?: Run;
  layer: Layer;
  opacity: number;
  selected?: string;
  onSelect?: (id: string) => void;
  onDraw?: (box: Box) => void;
  drawing?: boolean;
  showTargets: boolean;
  showCompeting: boolean;
  analyzing?: boolean;
  maxHeight?: string;
}) {
  const image = usePrivateImage(`/assets/${asset.id}/image`);
  const completed = run?.status === "completed" ? run : undefined;
  const heat = usePrivateImage(
    completed && layer !== "creative" ? `/runs/${completed.id}/${layer === "heatmap" ? "heatmap" : "overlay"}.png` : undefined,
  );
  const [start, setStart] = useState<[number, number]>();
  const [drag, setDrag] = useState<Box>();
  const point = (event: PointerEvent<HTMLDivElement>): [number, number] => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    ];
  };
  const scores = new Map(completed?.metrics?.targets.map((t) => [t.id, t]) ?? []);

  return (
    <div
      className={cx("relative mx-auto overflow-hidden rounded-[14px] bg-subtle select-none", drawing && "cursor-crosshair")}
      style={{
        aspectRatio: `${asset.width}/${asset.height}`,
        width: `min(100%, calc(${maxHeight} * ${asset.width / asset.height}))`,
      }}
      onPointerDown={(event) => {
        if (!drawing || !onDraw || event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
        event.preventDefault();
        setStart(point(event));
        setDrag(undefined);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => start && setDrag(pixelBox(start, point(event), asset.width, asset.height))}
      onPointerUp={(event) => {
        if (!start) return;
        const box = pixelBox(start, point(event), asset.width, asset.height);
        setStart(undefined);
        setDrag(undefined);
        if (validBox(box)) onDraw?.(box);
      }}
      onPointerCancel={() => {
        setStart(undefined);
        setDrag(undefined);
      }}
    >
      {!image ? (
        <div className="shimmer absolute inset-0" />
      ) : image.error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[13px] text-faint">
          <ImageOff className="size-5" strokeWidth={1.75} /> Couldn't load this creative.
        </div>
      ) : (
        <img src={image.url} alt={asset.label} draggable={false} className="content-image absolute inset-0 size-full rounded-[14px]" />
      )}
      {layer === "heatmap" && heat?.url && (
        <img src={heat.url} alt="Predicted attention heatmap" draggable={false} className="absolute inset-0 size-full mix-blend-normal" style={{ opacity }} />
      )}
      {layer === "overlay" && heat?.url && (
        <img src={heat.url} alt="Heatmap blended over the creative" draggable={false} className="absolute inset-0 size-full" style={{ opacity }} />
      )}
      {layer !== "creative" && !completed && !analyzing && (
        <div className="absolute inset-x-3 bottom-3 rounded-full glass px-3 py-1.5 text-center text-xs text-muted shadow-[var(--shadow-float)]">
          Analyze this variant to see predicted attention.
        </div>
      )}

      {showTargets &&
        targets.map((target) => {
          const score = scores.get(target.id);
          const isSelected = selected === target.id;
          return (
            <button
              key={target.id}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onSelect?.(target.id)}
              aria-label={`Select target ${target.label}`}
              className={cx(
                "focus-ring group/box absolute rounded-[6px] border transition-[background-color,box-shadow,opacity] duration-150",
                isSelected ? "z-10" : "bg-transparent",
              )}
              style={{
                ...boxStyle(target.box, asset.width, asset.height),
                borderColor: `var(--role-${target.role})`,
                backgroundColor: isSelected ? `color-mix(in oklab, var(--role-${target.role}) 14%, transparent)` : undefined,
                boxShadow: isSelected ? `0 0 0 3px color-mix(in oklab, var(--role-${target.role}) 30%, transparent)` : undefined,
              }}
            >
              <span
                className={cx(
                  "absolute -top-px -left-px flex max-w-[calc(100%+2px)] items-center gap-1 rounded-tl-[5px] rounded-br-[6px] px-1.5 py-[3px] text-[10.5px] leading-none font-semibold text-white transition-opacity duration-150",
                  isSelected ? "opacity-100" : "opacity-0 group-hover/box:opacity-100 group-focus-visible/box:opacity-100",
                )}
                style={{ background: `var(--role-${target.role})` }}
              >
                <span className="truncate">{target.label}</span>
                {score && <span className="tabular opacity-80">{percent(score.attention_share)}</span>}
              </span>
            </button>
          );
        })}
      {showCompeting &&
        completed?.competing_regions?.map((region, index) => (
          <div
            key={index}
            className="pointer-events-none absolute rounded-[6px] border-[1.5px] border-dashed border-white/90 shadow-[0_0_0_1px_rgb(0_0_0/.35)]"
            style={boxStyle(region.box, asset.width, asset.height)}
          >
            <span className="tabular absolute -top-px -left-px rounded-br-[6px] bg-black/70 px-1.5 py-[3px] text-[10.5px] leading-none font-semibold text-white">
              Competing {index + 1} · {percent(region.attention_share)}
            </span>
          </div>
        ))}
      {drag && (
        <div
          className="pointer-events-none absolute rounded-[6px] border-[1.5px] border-dashed border-accent bg-accent/10"
          style={boxStyle(drag, asset.width, asset.height)}
        />
      )}
      {analyzing && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[14px] bg-black/10">
          <div className="scan-line absolute inset-x-0 h-1/3 animate-[scan_1.6s_cubic-bezier(.4,0,.2,1)_infinite] bg-gradient-to-b from-transparent via-white/25 to-transparent" />
        </div>
      )}
    </div>
  );
}
