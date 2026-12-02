import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";

const ToastContext = createContext<(message: string, error?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; error: boolean; id: number }>();
  const show = useCallback((message: string, error = false) => setToast({ message, error, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), toast.error ? 9000 : 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, filter: "blur(4px)", transition: { duration: 0.15 } }}
              transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
              className="glass pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full py-2 ps-3 pe-1.5 text-[13px] shadow-[var(--shadow-float)]"
            >
              <span className={toast.error ? "text-negative" : "text-positive"}>
                {toast.error ? <X className="size-4" strokeWidth={2} /> : <Check className="size-4" strokeWidth={2} />}
              </span>
              <span>{toast.message}</span>
              <button
                aria-label="Dismiss"
                onClick={() => setToast(undefined)}
                className="focus-ring flex size-6 items-center justify-center rounded-full text-faint hover:bg-subtle"
              >
                <X className="size-3.5" strokeWidth={2} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
