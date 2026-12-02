import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Copy, Download, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import { importWorkspace, workspaceKey } from "../lib/workspace";
import { Button, Item, Stagger, cx } from "../components/ui";
import { useToast } from "../components/Toast";
import { DEMO, REPO_URL } from "../lib/demo";
import { timestamp } from "../lib/format";

function Row({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between py-2.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="flex items-center gap-2">
        {ok !== undefined && <span className={cx("size-1.5 rounded-full", ok ? "bg-positive" : "bg-line")} />}
        {value}
      </dd>
    </div>
  );
}

export function Settings() {
  const toast = useToast();
  const [revealed, setRevealed] = useState(false);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const health = useQuery({ queryKey: ["health"], queryFn: api.health });
  const h = health.data;
  const backup = () => {
    const url = URL.createObjectURL(new Blob([workspaceKey() + "\n"], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "veyo-workspace-key.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Workspace key downloaded. Keep it somewhere private.");
  };
  return (
    <main className="mx-auto max-w-2xl px-5 pt-14 pb-24 sm:px-8">
      <Stagger className="space-y-8">
        <Item>
          <span className="eyebrow">Settings</span>
          <h1 className="mt-2 text-3xl tracking-tight">
            Your workspace, <strong className="font-semibold">your key.</strong>
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            There are no accounts. This browser holds a private key; the server stores only its hash and scopes every
            campaign, variant, and result to it.
          </p>
        </Item>
        {DEMO ? (
          <Item className="card rounded-[22px] p-5 text-[14px] leading-relaxed text-muted">
            <h2 className="font-semibold tracking-tight text-foreground">This is a recorded demo</h2>
            <p className="mt-2">
              Static hosting can't run the PyTorch model, so every analysis and experiment here was recorded from the
              real app{h?.demo ? ` on ${timestamp(h.demo.recorded_at)}` : ""} and is replayed read-only.{" "}
              <a className="text-foreground underline decoration-border underline-offset-2" href={REPO_URL} target="_blank" rel="noreferrer">
                Run Veyo locally
              </a>{" "}
              to upload your own ads, run experiments, and get workspace keys.
            </p>
          </Item>
        ) : (<>
        <Item className="card rounded-[22px] p-5">
          <h2 className="font-semibold tracking-tight">Workspace key</h2>
          <div className="mt-3 flex items-center gap-2 rounded-[12px] bg-subtle py-2 ps-3 pe-1.5">
            <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-muted">
              {revealed ? workspaceKey() : "•••• •••• •••• •••• •••• •••• •••• ••••"}
            </code>
            <button onClick={() => setRevealed(!revealed)} aria-label={revealed ? "Hide key" : "Reveal key"}
              className="focus-ring flex size-7 items-center justify-center rounded-full text-faint hover:bg-surface hover:text-foreground">
              {revealed ? <EyeOff className="size-3.5" strokeWidth={1.75} /> : <Eye className="size-3.5" strokeWidth={1.75} />}
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            <Button size="sm" icon={<Download className="size-3.5" strokeWidth={1.75} />} onClick={backup}>Download</Button>
            <Button size="sm" icon={<Copy className="size-3.5" strokeWidth={1.75} />}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(workspaceKey());
                  toast("Workspace key copied.");
                } catch {
                  toast("Clipboard unavailable. Download your key instead.", true);
                }
              }}>
              Copy
            </Button>
          </div>
          <p className="mt-4 flex gap-2 text-xs leading-relaxed text-faint">
            <ShieldCheck className="size-4 shrink-0" strokeWidth={1.75} />
            Anyone with this key can open this workspace. Clearing browser storage without a backup loses access.
          </p>
        </Item>
        <Item className="card rounded-[22px] p-5">
          <h2 className="font-semibold tracking-tight">Open another workspace</h2>
          <form className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                importWorkspace(key);
                location.assign("/");
              } catch (err) {
                setError((err as Error).message);
              }
            }}>
            <input value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false}
              placeholder="64-character workspace key" aria-label="Workspace key" required minLength={64} maxLength={64}
              className="focus-ring h-9 min-w-0 flex-1 rounded-[10px] border border-border bg-surface px-3 font-mono text-[12px]" />
            <Button variant="primary" type="submit" trailing={<ArrowRight className="size-3.5" strokeWidth={2} />}>Open</Button>
          </form>
          {error && <p className="mt-2 text-xs text-negative" role="alert">{error}</p>}
        </Item>
        </>)}
        <Item className="card rounded-[22px] p-5">
          <h2 className="font-semibold tracking-tight">Service</h2>
          <dl className="mt-2 divide-y divide-border">
            <Row label="API" value={DEMO ? "Recorded responses" : health.isError ? "Unavailable" : health.isPending ? "Checking…" : "Connected"} ok={!!h} />
            <Row label="Attention model" value={h ? `DeepGaze IIE · ${h.loaded ? "loaded" : "loads on first run"}` : "—"} ok={h?.loaded} />
            <Row label="Database" value={h ? (h.database === "postgresql" ? "PostgreSQL" : h.database) : "—"} ok={!!h} />
            <Row label="Image storage" value={h ? (h.storage === "cloud" ? "Cloud Storage" : "Local files") : "—"} ok={!!h} />
            <Row label="Creative review" value={h ? (h.reviewer.configured ? `${h.reviewer.model} via LangChain` : "Off — no API key") : "—"} ok={h?.reviewer.configured} />
          </dl>
        </Item>
      </Stagger>
    </main>
  );
}
