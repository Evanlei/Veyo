import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus } from "lucide-react";
import { Dialog } from "./Dialog";
import { Button, Segmented, cx } from "./ui";
import { useToast } from "./Toast";
import { api } from "../lib/api";
import { titleFromFile } from "../lib/format";
import { OBJECTIVES } from "../lib/roles";
import type { Objective } from "../types";

export function NewCampaignDialog({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [name, setName] = useState("");
  const [objective, setObjective] = useState<Objective>("awareness");
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const toast = useToast();
  const client = useQueryClient();
  const create = useMutation({
    mutationFn: () => api.create(file!, name.trim() || "Untitled creative", objective),
    onSuccess: (project) => {
      client.invalidateQueries({ queryKey: ["projects"] });
      navigate(`/campaign/${project.id}`);
    },
    onError: (error: Error) => toast(error.message, true),
  });
  const choose = (next?: File) => {
    if (!next) return;
    if (!/^image\/(png|jpeg)$/.test(next.type)) return toast("Choose a PNG or JPEG.", true);
    setFile(next);
    setName((current) => current || titleFromFile(next.name));
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(next);
    });
  };
  return (
    <Dialog title="New campaign" description="Upload the original creative. You can add variants later." onClose={onClose}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          choose(e.dataTransfer.files[0]);
        }}
        className={cx(
          "focus-ring flex h-56 w-full items-center justify-center overflow-hidden rounded-[14px] border border-dashed transition-colors duration-150",
          dragging ? "border-accent bg-accent-soft" : "border-line bg-subtle hover:border-faint",
        )}
      >
        {preview ? (
          <img src={preview} alt="Selected creative" className="content-image h-full w-full object-contain p-2" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-[13px] text-faint">
            <ImagePlus className="size-6" strokeWidth={1.5} />
            Drop a PNG or JPEG, or click to browse
            <span className="text-xs text-faint/70">Up to 12 MB · longest side scaled to 1600 px</span>
          </span>
        )}
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => choose(e.target.files?.[0])} />
      <label className="mt-4 block">
        <span className="eyebrow">Name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          placeholder="Spring launch — hero"
          className="focus-ring mt-1.5 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-sm placeholder:text-faint/70"
        />
      </label>
      <div className="mt-4">
        <span className="eyebrow">Campaign objective</span>
        <div className="mt-1.5">
          <Segmented
            id="new-objective"
            value={objective}
            onChange={setObjective}
            options={OBJECTIVES.map((o) => ({ key: o.id, label: o.label }))}
          />
        </div>
        <p className="mt-1.5 text-xs text-faint">{OBJECTIVES.find((o) => o.id === objective)?.hint}</p>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" disabled={!file} loading={create.isPending} onClick={() => create.mutate()}>
          Create campaign
        </Button>
      </div>
    </Dialog>
  );
}
