"""Campaign priorities: which elements a campaign needs seen, and how well attention follows them.

A campaign objective sets a weight per element role. Each target's weight is that role
weight multiplied by the target's own priority (1-3). The campaign score summarizes
whether predicted attention lands on the weighted targets. It is a description of one
model's prediction against a stated plan, not a forecast of recall or conversion.
"""
from __future__ import annotations

ROLES = ("product", "headline", "logo", "cta", "other")
OBJECTIVES: dict[str, dict[str, int]] = {
    # Be remembered: the mark and the message come first.
    "awareness": {"logo": 3, "headline": 2, "product": 2, "cta": 1, "other": 1},
    # Be evaluated: the product carries the decision.
    "consideration": {"product": 3, "headline": 2, "logo": 1, "cta": 1, "other": 1},
    # Be acted on: the call to action and the offer lead.
    "conversion": {"cta": 3, "product": 2, "headline": 1, "logo": 1, "other": 1},
}


def default_weights(objective: str) -> dict[str, int]:
    if objective not in OBJECTIVES:
        raise ValueError("Choose awareness, consideration, or conversion.")
    return dict(OBJECTIVES[objective])


def target_weight(target: dict, weights: dict[str, int]) -> int:
    return int(weights.get(target["role"], 1)) * int(target.get("priority", 1))


def campaign_score(scored_targets: list[dict], objective: str, weights: dict[str, int]) -> dict:
    """Summarize priority-weighted attention for targets that already carry shares.

    - weighted_share: the weighted mean attention share across targets.
    - weighted_lift: weighted attention divided by weighted area; 1.0 means the
      priority targets receive exactly their pixel share, above 1.0 means more.
    - aligned: the target the plan ranks first is also the one with most attention.
    """
    if not scored_targets:
        raise ValueError("A campaign score needs at least one measured target.")
    rows = [{"id": t["id"], "label": t["label"], "role": t["role"],
             "weight": target_weight(t, weights), "attention_share": t["attention_share"],
             "area_share": t["area_share"]} for t in scored_targets]
    total_weight = sum(r["weight"] for r in rows)
    weighted_attention = sum(r["weight"] * r["attention_share"] for r in rows)
    weighted_area = sum(r["weight"] * r["area_share"] for r in rows)
    planned = sorted(rows, key=lambda r: (-r["weight"], r["label"]))
    actual = sorted(rows, key=lambda r: -r["attention_share"])
    plan_rank = {r["id"]: i + 1 for i, r in enumerate(planned)}
    actual_rank = {r["id"]: i + 1 for i, r in enumerate(actual)}
    return {
        "objective": objective,
        "weights": dict(weights),
        "weighted_share": weighted_attention / total_weight,
        "weighted_lift": weighted_attention / weighted_area if weighted_area else 0.0,
        "aligned": planned[0]["id"] == actual[0]["id"],
        "priority_leader": planned[0]["id"],
        "attention_leader": actual[0]["id"],
        "targets": [{"id": r["id"], "weight": r["weight"], "planned_rank": plan_rank[r["id"]],
                     "actual_rank": actual_rank[r["id"]]} for r in rows],
        "note": "Weighted by campaign priorities. Model prediction, not measured recall or sales.",
    }
