import { Crosshair, Trash2 } from "lucide-react";
import { Button, Empty, IconButton, Kbd, RoleDot, cx } from "./ui";
import { ROLES, ROLE_LABEL } from "../lib/roles";
import type { Role, Target } from "../types";

export function TargetsPanel({
  targets,
  selected,
  onSelect,
  onChange,
  drawing,
  onToggleDraw,
  dirty,
  confirmed,
  error,
  saving,
  onSave,
}: {
  targets: Target[];
  selected?: string;
  onSelect: (id: string) => void;
  onChange: (targets: Target[]) => void;
  drawing: boolean;
  onToggleDraw: () => void;
  dirty: boolean;
  confirmed: boolean;
  error?: string;
  saving: boolean;
  onSave: () => void;
}) {
  const patch = (id: string, value: Partial<Target>) =>
    onChange(targets.map((t) => (t.id === id ? { ...t, ...value } : t)));
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-faint">
          Mark up to 8 elements. Priority multiplies the campaign weight for that element's role.
        </p>
        <Button
          size="sm"
          variant={drawing ? "primary" : "secondary"}
          icon={<Crosshair className="size-3.5" strokeWidth={2} />}
          onClick={onToggleDraw}
          disabled={targets.length >= 8 && !drawing}
          trailing={<Kbd>D</Kbd>}
        >
          {drawing ? "Drawing" : "Draw"}
        </Button>
      </div>

      {targets.length === 0 ? (
        <div className="mt-4 rounded-[14px] bg-subtle">
          <Empty icon={<Crosshair className="size-4" strokeWidth={1.75} />} title="No targets yet">
            Press <Kbd>D</Kbd> and drag a box around the product, headline, logo, or call to action.
          </Empty>
        </div>
      ) : (
        <ul className="mt-4 space-y-1.5">
          {targets.map((target) => (
            <li
              key={target.id}
              onClick={() => onSelect(target.id)}
              className={cx(
                "group rounded-[14px] p-2.5 transition-colors duration-150",
                selected === target.id ? "bg-subtle shadow-[inset_0_0_0_1px_var(--border-color)]" : "hover:bg-subtle/60",
              )}
            >
              <div className="flex items-center gap-2">
                <RoleDot role={target.role} className="ms-1" />
                <input
                  value={target.label}
                  maxLength={80}
                  aria-label="Target name"
                  onChange={(e) => patch(target.id, { label: e.target.value })}
                  className="focus-ring h-7 min-w-0 flex-1 rounded-md bg-transparent px-1.5 text-[13.5px] font-medium hover:bg-surface focus:bg-surface"
                />
                <select
                  value={target.role}
                  aria-label="Element role"
                  onChange={(e) => patch(target.id, { role: e.target.value as Role })}
                  className="focus-ring h-7 rounded-md border border-border bg-surface px-1.5 text-[12px] text-muted"
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABEL[role]}
                    </option>
                  ))}
                </select>
                <IconButton
                  label={`Remove ${target.label}`}
                  className="size-7 opacity-60 hover:text-negative group-hover:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange(targets.filter((t) => t.id !== target.id));
                  }}
                >
                  <Trash2 className="size-3.5" strokeWidth={1.75} />
                </IconButton>
              </div>
              <div className="mt-2 flex items-center gap-2 ps-4">
                <span className="text-[11px] text-faint">Priority</span>
                <div className="flex gap-1" role="radiogroup" aria-label={`${target.label} priority`}>
                  {[1, 2, 3].map((value) => (
                    <button
                      key={value}
                      role="radio"
                      aria-checked={target.priority === value}
                      onClick={(e) => {
                        e.stopPropagation();
                        patch(target.id, { priority: value });
                      }}
                      className={cx(
                        "focus-ring h-5 w-7 rounded-full text-[11px] font-medium tabular transition-colors duration-150",
                        target.priority >= value ? "bg-foreground text-background" : "bg-surface text-faint shadow-[var(--shadow-border)]",
                      )}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                <span className="tabular ms-auto font-mono text-[10.5px] text-faint">
                  {target.box[2] - target.box[0]}×{target.box[3] - target.box[1]} px
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
        <span className={cx("text-xs", error ? "text-negative" : "text-faint")}>
          {error ?? (dirty ? "Unsaved changes" : confirmed ? "Saved and confirmed" : "Save to confirm these targets")}
        </span>
        <Button variant="primary" size="sm" onClick={onSave} disabled={!!error || targets.length === 0 || (!dirty && confirmed)} loading={saving}>
          Save targets
        </Button>
      </div>
    </div>
  );
}
