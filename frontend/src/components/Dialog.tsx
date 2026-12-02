import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./ui";

export function Dialog({
  title,
  description,
  children,
  onClose,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[min(520px,calc(100vw-32px))] overscroll-contain rounded-[22px] border border-transparent bg-surface p-0 text-foreground shadow-[0_0_0_1px_rgb(0_0_0/.06),0_24px_48px_-24px_rgb(0_0_0/.35)] backdrop:bg-black/30 backdrop:backdrop-blur-[2px] open:animate-[dialog-in_300ms_cubic-bezier(.23,1,.32,1)]"
    >
      <style>{`@keyframes dialog-in{from{opacity:0;transform:translateY(12px);filter:blur(4px)}}@media (prefers-reduced-motion: reduce){@keyframes dialog-in{from{opacity:0}}}`}</style>
      <div className="flex items-start gap-3 px-6 pt-5">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">{title}</h2>
          {description && <p className="mt-1 text-[13px] text-faint">{description}</p>}
        </div>
        <IconButton label="Close" onClick={onClose} className="-me-2">
          <X className="size-4" strokeWidth={1.75} />
        </IconButton>
      </div>
      <div className="px-6 pt-4 pb-6">{children}</div>
    </dialog>
  );
}
