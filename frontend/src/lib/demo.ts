/**
 * Read-only demo: replays genuine recorded API responses from /demo (see scripts/record_demo.py).
 * Built with VITE_DEMO=1 for static hosting, where the PyTorch model cannot run.
 */
export const DEMO = import.meta.env.VITE_DEMO === "1";
export const DEMO_MESSAGE =
  "This is a read-only demo of recorded results. Run Veyo locally to analyze your own ads.";
export const REPO_URL = "https://github.com/Evanlei/Veyo";

async function fetchDemo(file: string, blob: boolean) {
  const response = await fetch(`/demo/${file}`);
  if (!response.ok) throw new Error(DEMO_MESSAGE);
  try {
    return blob ? await response.blob() : await response.json();
  } catch {
    throw new Error(DEMO_MESSAGE);
  }
}

export async function demoRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const get = (file: string, blob = false) => fetchDemo(file, blob) as Promise<T>;
  let m: RegExpMatchArray | null;
  if (method === "GET") {
    if (path === "/health") return get("health.json");
    if (path === "/samples") return get("samples.json");
    if (path === "/projects") return get("projects.json");
    if ((m = path.match(/^\/projects\/([a-f0-9]{32})$/))) return get(`projects/${m[1]}.json`);
    if ((m = path.match(/^\/assets\/([a-f0-9]{32})\/image$/))) return get(`assets/${m[1]}.webp`, true);
    if ((m = path.match(/^\/runs\/([a-f0-9]{32})\/(heatmap|overlay)\.png$/))) return get(`runs/${m[1]}/${m[2]}.webp`, true);
  }
  if (method === "POST" && path === "/comparisons") {
    const body = JSON.parse(String(options.body));
    return get(`comparisons/${body.before_run_id}_${body.after_run_id}.json`);
  }
  if (method === "POST" && (m = path.match(/^\/samples\/([a-z0-9-]+)$/))) {
    const samples = (await fetchDemo("samples.json", false)) as { id: string; demo_project: string }[];
    const sample = samples.find((s) => s.id === m![1]);
    if (sample) return get(`projects/${sample.demo_project}.json`);
  }
  throw new Error(DEMO_MESSAGE);
}
