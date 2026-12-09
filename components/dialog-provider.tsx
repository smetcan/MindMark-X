"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

export type DialogVariant = "info" | "success" | "warning" | "error" | "danger";

export interface AlertOptions {
  title?: string;
  message: string;
  variant?: DialogVariant;
  confirmText?: string;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  variant?: DialogVariant;
  confirmText?: string;
  cancelText?: string;
}

type QueuedDialogRequest =
  | {
      kind: "alert";
      title: string;
      message: string;
      variant: DialogVariant;
      confirmText: string;
      resolve: () => void;
    }
  | {
      kind: "confirm";
      title: string;
      message: string;
      variant: DialogVariant;
      confirmText: string;
      cancelText: string;
      resolve: (confirmed: boolean) => void;
    };

interface DialogContextValue {
  showAlert: (input: string | AlertOptions) => Promise<void>;
  showConfirm: (input: string | ConfirmOptions) => Promise<boolean>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

const DEFAULT_TITLES: Record<DialogVariant, { alert: string; confirm: string }> = {
  info: { alert: "Bilgi", confirm: "Onay" },
  success: { alert: "Başarılı", confirm: "Onay" },
  warning: { alert: "Uyarı", confirm: "Emin misiniz?" },
  error: { alert: "Hata", confirm: "Onay" },
  danger: { alert: "Dikkat", confirm: "Silme Onayı" },
};

const VARIANT_META: Record<
  DialogVariant,
  {
    iconColor: string;
    confirmBtn: string;
  }
> = {
  info: {
    iconColor: "text-slate-600 dark:text-zinc-300",
    confirmBtn:
      "bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950",
  },
  success: {
    iconColor: "text-emerald-600 dark:text-emerald-400",
    confirmBtn:
      "bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950",
  },
  warning: {
    iconColor: "text-amber-600 dark:text-amber-400",
    confirmBtn:
      "bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950",
  },
  error: {
    iconColor: "text-rose-600 dark:text-rose-400",
    confirmBtn: "bg-rose-600 hover:bg-rose-700 text-white",
  },
  danger: {
    iconColor: "text-rose-600 dark:text-rose-400",
    confirmBtn: "bg-rose-600 hover:bg-rose-700 text-white",
  },
};

function VariantIcon({ variant }: { variant: DialogVariant }) {
  if (variant === "success") return <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />;
  if (variant === "error") return <XCircle className="h-4 w-4" strokeWidth={1.5} />;
  if (variant === "warning" || variant === "danger") {
    return <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />;
  }
  return <Info className="h-4 w-4" strokeWidth={1.5} />;
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const [activeRequest, setActiveRequest] = useState<QueuedDialogRequest | null>(null);
  const activeRef = useRef<QueuedDialogRequest | null>(null);
  const queueRef = useRef<QueuedDialogRequest[]>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  const titleId = useId();
  const descId = useId();

  const enqueue = useCallback((req: QueuedDialogRequest) => {
    if (!activeRef.current) {
      activeRef.current = req;
      setActiveRequest(req);
    } else {
      queueRef.current.push(req);
    }
  }, []);

  const showAlert = useCallback(
    (input: string | AlertOptions): Promise<void> => {
      const opts = typeof input === "string" ? { message: input } : input;
      const variant = opts.variant ?? "info";
      return new Promise<void>((resolve) => {
        enqueue({
          kind: "alert",
          title: opts.title || DEFAULT_TITLES[variant].alert,
          message: opts.message,
          variant,
          confirmText: opts.confirmText || "Tamam",
          resolve,
        });
      });
    },
    [enqueue]
  );

  const showConfirm = useCallback(
    (input: string | ConfirmOptions): Promise<boolean> => {
      const opts = typeof input === "string" ? { message: input } : input;
      const variant = opts.variant ?? "warning";
      return new Promise<boolean>((resolve) => {
        enqueue({
          kind: "confirm",
          title: opts.title || DEFAULT_TITLES[variant].confirm,
          message: opts.message,
          variant,
          confirmText: opts.confirmText || "Onayla",
          cancelText: opts.cancelText || "İptal",
          resolve,
        });
      });
    },
    [enqueue]
  );

  // Open native modal when an active request enters state
  useEffect(() => {
    if (!activeRequest) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.returnValue = "";
    if (!dialog.open) {
      dialog.showModal();
    }

    const focusSafeAction =
      activeRequest.kind === "confirm" &&
      (activeRequest.variant === "danger" || activeRequest.variant === "warning");
    const targetBtn = focusSafeAction ? cancelBtnRef.current : confirmBtnRef.current;
    targetBtn?.focus();
  }, [activeRequest]);

  // Fallback for browsers lacking HTMLDialogElement `closedby="any"` light-dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      if (!dialog.open) return;
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!dialog.open) return;
      if (pressedOutside && isOutside(e)) {
        dialog.close("");
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  // Resolve any pending dialogs on unmount
  useEffect(() => {
    return () => {
      const active = activeRef.current;
      if (active) {
        if (active.kind === "confirm") active.resolve(false);
        else active.resolve();
        activeRef.current = null;
      }
      while (queueRef.current.length > 0) {
        const pending = queueRef.current.shift();
        if (!pending) continue;
        if (pending.kind === "confirm") pending.resolve(false);
        else pending.resolve();
      }
    };
  }, []);

  const handleClose = () => {
    const dialog = dialogRef.current;
    const confirmed = dialog?.returnValue === "confirm";
    if (dialog) {
      dialog.returnValue = "";
    }

    const finished = activeRef.current;
    const next = queueRef.current.shift() || null;
    activeRef.current = next;
    setActiveRequest(next);

    if (finished) {
      if (finished.kind === "confirm") {
        finished.resolve(confirmed);
      } else {
        finished.resolve();
      }
    }
  };

  const variant: DialogVariant = activeRequest?.variant ?? "info";
  const meta = VARIANT_META[variant];

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm }}>
      {children}

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClose={handleClose}
        {...({ closedby: "any" } as Record<string, string>)}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 p-0 text-slate-900 dark:text-zinc-100 shadow-lg"
      >
        {activeRequest && (
          <form method="dialog" className="p-5 space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`shrink-0 ${meta.iconColor}`}>
                  <VariantIcon variant={variant} />
                </span>
                <h2
                  id={titleId}
                  className="text-[15px] font-medium text-slate-900 dark:text-zinc-100 leading-snug"
                >
                  {activeRequest.title}
                </h2>
              </div>

              <button
                type="submit"
                value="cancel"
                aria-label="Kapat"
                className="p-1 text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-md transition-colors shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Message */}
            <p
              id={descId}
              className="text-[13px] text-slate-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line"
            >
              {activeRequest.message}
            </p>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-zinc-800">
              {activeRequest.kind === "confirm" && (
                <button
                  ref={cancelBtnRef}
                  type="submit"
                  value="cancel"
                  className="px-3.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 text-xs font-medium transition-colors cursor-pointer"
                >
                  {activeRequest.cancelText}
                </button>
              )}

              <button
                ref={confirmBtnRef}
                type="submit"
                value="confirm"
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${meta.confirmBtn}`}
              >
                {activeRequest.confirmText}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error("useDialog must be used inside DialogProvider");
  }
  return ctx;
}
