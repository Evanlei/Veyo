import { Crosshair, X } from "lucide-react";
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
  const patch = (id: string, value: Partial<Target>) => onChange(targets.map((t) => (t.id === id ? { ...t, ...value } : t)));
  const needsSave = dirty || !confirmed;
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-faint">{drawing ? "Drag a box on the creative." : "What should people see?"}</p>
        <Button size="sm" variant={drawing ? "primary" : "ghost"} icon={<Crosshair className="size-3.5" strokeWidth={2} />}
          onClick={onToggleDraw} disabled={targets.length >= 8 && !drawing} trailing={!drawing && <Kbd>D</Kbd>}>
          {drawing ? "Cancel" : "Draw"}
        </Button>
      </div>

      {targets.length === 0 ? (
        <Empty title="No targets yet">Press <Kbd>D</Kbd> and box the product, headline, logo, or call to action.</Empty>
      ) : (
        <ul className="mt-4 -mx-2">
          {targets.map((target) => (
            <li key={target.id} onClick={() => onSelect(target.id)}
              className={cx("group flex items-center gap-2 rounded-[12px] px-2 py-1.5 transition-colors duration-150",
                selected === target.id ? "bg-subtle" : "hover:bg-subtle/50")}>
              <RoleDot role={target.role} />
              <input value={target.label} maxLength={80} aria-label="Target name"
                onChange={(e) => patch(target.id, { label: e.target.value })}
                className="focus-ring h-7 min-w-0 flex-1 rounded-md bg-transparent px-1 text-[14px]" />
              <select value={target.role} aria-label="Element role"
                onChange={(e) => patch(target.id, { role: e.target.value as Role })}
                className="focus-ring h-7 cursor-pointer rounded-md bg-transparent text-right text-[12.5px] text-faint hover:text-muted">
                {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
              </select>
              <div className="flex gap-0.5 px-1" role="radiogroup" aria-label={`${target.label} priority`} title="Priority">
                {[1, 2, 3].map((value) => (
                  <button key={value} role="radio" aria-checked={target.priority === value} aria-label={`Priority ${value}`}
                    onClick={(e) => { e.stopPropagation(); patch(target.id, { priority: value }); }}
                    className={cx("focus-ring size-2 rounded-full transition-colors duration-150",
                      target.priority >= value ? "bg-foreground/70" : "bg-line hover:bg-faint")} />
                ))}
              </div>
              <IconButton label={`Remove ${target.label}`} className="size-6 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                onClick={(e) => { e.stopPropagation(); onChange(targets.filter((t) => t.id !== target.id)); }}>
                <X className="size-3.5" strokeWidth={1.75} />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      {targets.length > 0 && (needsSave || error) && (
        <div className="mt-5 flex items-center justify-between gap-3">
          <span className={cx("text-xs", error ? "text-negative" : "text-faint")}>{error ?? "Unsaved changes"}</span>
          <Button variant="primary" size="sm" onClick={onSave} disabled={!!error} loading={saving}>Save</Button>
        </div>
      )}
    </div>
  );
}
