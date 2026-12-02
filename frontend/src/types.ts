export type Box = [number, number, number, number];
export type Role = "product" | "headline" | "logo" | "cta" | "other";
export type Objective = "awareness" | "consideration" | "conversion";
export interface Target {
  id: string;
  label: string;
  role: Role;
  box: Box;
  priority: number;
}
export interface TargetMetric extends Target {
  weight: number;
  attention_share: number;
  area_share: number;
  relative_attention: number;
}
export interface Campaign {
  objective: Objective;
  weights: Record<Role, number>;
}
export interface CampaignScore {
  objective: Objective;
  weights: Record<Role, number>;
  weighted_share: number;
  weighted_lift: number;
  aligned: boolean;
  priority_leader: string;
  attention_leader: string;
  targets: { id: string; weight: number; planned_rank: number; actual_rank: number }[];
  note: string;
}
export interface Asset {
  id: string;
  project_id: string;
  label: string;
  created_at: string;
  width: number;
  height: number;
  sha256: string;
  targets: Target[];
  confirmed: boolean;
  parent_id: string | null;
  provenance: {
    kind: string;
    sample?: string;
    resized?: boolean;
    source_width?: number;
    source_height?: number;
    changed_pixel_share?: number;
    settings?: Partial<Adjustment>;
  };
}
export interface Run {
  id: string;
  project_id: string;
  asset_id: string;
  created_at: string;
  completed_at: string | null;
  status: "running" | "completed" | "failed";
  width: number;
  height: number;
  targets: Target[];
  error?: string;
  cached?: boolean;
  seconds?: number;
  model?: {
    model: string;
    source_commit: string;
    centerbias: string;
    device: string;
    package_version: string;
  };
  campaign?: CampaignScore;
  metrics?: {
    targets: TargetMetric[];
    attention_share: number;
    area_share: number;
    overlap_note: string;
  };
  competing_regions?: { box: Box; attention_share: number; label: string }[];
}
export interface Adjustment {
  label: string;
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
  target_id: string | null;
}
export interface ExperimentResult {
  targets: {
    label: string;
    role: Role;
    delta_pp: number;
    relative_delta: number;
    before: number;
    after: number;
  }[];
  campaign: CampaignDelta;
  changed_pixel_share: number;
}
export interface CampaignDelta {
  same_plan: boolean;
  before: number;
  after: number;
  delta_pp: number;
  lift_before: number;
  lift_after: number;
}
export interface Experiment {
  id: string;
  project_id: string;
  source_asset_id: string;
  revised_asset_id: string | null;
  before_run_id: string | null;
  after_run_id: string | null;
  origin: "manual" | "review";
  review_id: string | null;
  hypothesis: string | null;
  adjustment: Adjustment;
  status: "running" | "completed" | "failed";
  result: ExperimentResult | null;
  error: string | null;
  created_at: string;
}
export interface SuggestedExperiment {
  target_id: string;
  label: string;
  hypothesis: string;
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
}
export interface Review {
  id: string;
  run_id: string;
  model: string;
  created_at: string;
  brief: {
    headline: string;
    observations: string[];
    experiments: SuggestedExperiment[];
  };
}
export interface Project {
  id: string;
  name: string;
  brand: string | null;
  archived: boolean;
  created_at: string;
  campaign: Campaign;
  source: { source: string; credit: string; license: string; year: number } | null;
  assets: Asset[];
  runs: Run[];
  experiments: Experiment[];
  reviews: Review[];
}
export interface ProjectSummary
  extends Omit<Project, "assets" | "runs" | "experiments" | "reviews"> {
  cover_asset: Asset | null;
  asset_count: number;
  analysis_count: number;
  experiment_count: number;
  latest_run: Run | null;
}
export interface Sample {
  id: string;
  name: string;
  brand: string;
  year: number;
  objective: Objective;
  image: string;
  source: string;
  credit: string;
  license: string;
  available: boolean;
  target_count: number;
}
export interface Health {
  status: string;
  model: string;
  loaded: boolean;
  busy: boolean;
  storage: string;
  database: string;
  reviewer: { configured: boolean; model: string };
  demo?: { recorded_at: string };
}
export interface Comparison {
  before: Run;
  after: Run;
  same_dimensions: boolean;
  note: string;
  campaign: CampaignDelta;
  targets: {
    label: string;
    role: Role;
    before: TargetMetric;
    after: TargetMetric;
    delta_pp: number;
    relative_delta: number;
  }[];
}
