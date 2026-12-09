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
    iconBg: string;
    iconColor: string;
    confirmBtn: string;
  }
> = {
  info: {
    iconBg: "bg-blue-500/10 border-blue-500/20",
    iconColor: "text-blue-400",
    confirmBtn: "bg-blue-600 hover:bg-blue-500 text-white",
  },
  success: {
    iconBg: "bg-emerald-500/10 border-emerald-500/20",
    iconColor: "text-emerald-400",
    confirmBtn: "bg-emerald-600 hover:bg-emerald-500 text-white",
  },
  warning: {
    iconBg: "bg-amber-500/10 border-amber-500/20",
    iconColor: "text-amber-400",
    confirmBtn: "bg-amber-600 hover:bg-amber-500 text-white",
  },
  error: {
    iconBg: "bg-red-500/10 border-red-500/20",
    iconColor: "text-red-400",
    confirmBtn: "bg-red-600 hover:bg-red-500 text-white",
  },
  danger: {
    iconBg: "bg-red-500/10 border-red-500/20",
    iconColor: "text-red-400",
    confirmBtn: "bg-red-600 hover:bg-red-500 text-white",
  },
};

function VariantIcon({ variant }: { variant: DialogVariant }) {
  if (variant === "success") return <CheckCircle2 size={18} />;
  if (variant === "error") return <XCircle size={18} />;
  if (variant === "warning" || variant === "danger") return <AlertTriangle size={18} />;
  return <Info size={18} />;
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
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-zinc-900 border border-zinc-800 p-0 text-zinc-100 shadow-2xl shadow-black/70"
      >
        {activeRequest && (
          <form method="dialog" className="p-6 space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconBg} ${meta.iconColor}`}
                >
                  <VariantIcon variant={variant} />
                </div>
                <h2 id={titleId} className="text-base font-semibold text-zinc-100 leading-snug">
                  {activeRequest.title}
                </h2>
              </div>

              <button
                type="submit"
                value="cancel"
                aria-label="Kapat"
                className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg transition-colors shrink-0 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Message */}
            <p id={descId} className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
              {activeRequest.message}
            </p>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              {activeRequest.kind === "confirm" && (
                <button
                  ref={cancelBtnRef}
                  type="submit"
                  value="cancel"
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-xs font-medium transition-colors cursor-pointer"
                >
                  {activeRequest.cancelText}
                </button>
              )}

              <button
                ref={confirmBtnRef}
                type="submit"
                value="confirm"
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors shadow-sm cursor-pointer ${meta.confirmBtn}`}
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
