import { workspaceKey } from "./workspace";
import { DEMO, demoRequest } from "./demo";
import type {
  Adjustment,
  Asset,
  Campaign,
  Comparison,
  Experiment,
  Health,
  Objective,
  Project,
  ProjectSummary,
  Review,
  Run,
  Sample,
  Target,
} from "../types";

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (DEMO) return demoRequest<T>(path, options);
  const headers = new Headers(options.headers);
  headers.set("X-Workspace-Key", workspaceKey());
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api${path}`, { ...options, headers });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new Error("Cannot reach Veyo. Check your connection and try again.");
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const detail =
      typeof error.detail === "string"
        ? error.detail
        : "Check your input and try again.";
    throw new Error(detail);
  }
  if (
    response.headers.get("content-type")?.includes("application/json") &&
    !path.endsWith("report.json")
  )
    return response.json();
  return (await response.blob()) as T;
}

const json = (body: unknown) => JSON.stringify(body);
export const api = {
  health: () => request<Health>("/health"),
  samples: () => request<Sample[]>("/samples"),
  projects: () => request<ProjectSummary[]>("/projects"),
  project: (id: string) => request<Project>(`/projects/${id}`),
  create: (file: File, name: string, objective: Objective) => {
    const body = new FormData();
    body.set("image", file);
    body.set("name", name);
    body.set("objective", objective);
    return request<Project>("/projects", { method: "POST", body });
  },
  update: (id: string, patch: { name?: string; archived?: boolean }) =>
    request<Project>(`/projects/${id}`, { method: "PATCH", body: json(patch) }),
  campaign: (id: string, plan: Campaign) =>
    request<Project>(`/projects/${id}/campaign`, {
      method: "PUT",
      body: json(plan),
    }),
  upload: (id: string, file: File, label: string, parentId: string) => {
    const body = new FormData();
    body.set("image", file);
    body.set("label", label);
    body.set("parent_id", parentId);
    return request<Asset>(`/projects/${id}/assets`, { method: "POST", body });
  },
  targets: (id: string, targets: Target[]) =>
    request<Asset>(`/assets/${id}/targets`, {
      method: "PUT",
      body: json({ targets, confirmed: true }),
    }),
  analyze: (id: string) =>
    request<Run>(`/assets/${id}/analyze`, { method: "POST" }),
  experiment: (
    id: string,
    adjustment: Adjustment,
    hypothesis?: string,
    reviewId?: string,
  ) =>
    request<Experiment>(`/assets/${id}/experiments`, {
      method: "POST",
      body: json({
        adjustment,
        hypothesis: hypothesis || null,
        origin: reviewId ? "review" : "manual",
        review_id: reviewId ?? null,
      }),
    }),
  review: (runId: string) =>
    request<Review>(`/runs/${runId}/review`, { method: "POST" }),
  compare: (before: string, after: string) =>
    request<Comparison>("/comparisons", {
      method: "POST",
      body: json({ before_run_id: before, after_run_id: after }),
    }),
  sample: (id: string) =>
    request<Project>(`/samples/${id}`, { method: "POST" }),
};

export async function download(path: string, filename: string) {
  const blob = await request<Blob>(path);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
