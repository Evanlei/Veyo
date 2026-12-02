import type { Objective, Role } from "../types";

export const ROLES: Role[] = ["product", "headline", "logo", "cta", "other"];
export const ROLE_LABEL: Record<Role, string> = {
  product: "Product",
  headline: "Headline",
  logo: "Logo",
  cta: "Call to action",
  other: "Other",
};
export const roleColor = (role: Role) => `var(--role-${role})`;
export const OBJECTIVES: { id: Objective; label: string; hint: string }[] = [
  { id: "awareness", label: "Awareness", hint: "Be remembered — mark and message lead." },
  { id: "consideration", label: "Consideration", hint: "Be evaluated — the product carries it." },
  { id: "conversion", label: "Conversion", hint: "Be acted on — the call to action leads." },
];
export const DEFAULT_WEIGHTS: Record<Objective, Record<Role, number>> = {
  awareness: { logo: 3, headline: 2, product: 2, cta: 1, other: 1 },
  consideration: { product: 3, headline: 2, logo: 1, cta: 1, other: 1 },
  conversion: { cta: 3, product: 2, headline: 1, logo: 1, other: 1 },
};
