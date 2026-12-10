"use client";

import { useEffect, useRef } from "react";
import { FiArrowDownRight, FiArrowUpRight, FiCheck, FiInfo, FiX } from "react-icons/fi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { toastDismissed, type Toast } from "@/store/uiSlice";
import styles from "./Toasts.module.scss";

const TOAST_MS = 4500;

const ICONS = {
  info: <FiInfo />,
  success: <FiCheck />,
  up: <FiArrowUpRight />,
  down: <FiArrowDownRight />,
};

function ToastItem({ toast }: { toast: Toast }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const timer = window.setTimeout(() => dispatch(toastDismissed(toast.id)), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [dispatch, toast.id]);

  return (
    <div className={`${styles.toast} ${styles[toast.tone]}`} data-testid="toast">
      <span className={styles.icon} aria-hidden="true">
        {ICONS[toast.tone]}
      </span>
      <p className={styles.text}>{toast.text}</p>
      <button
        type="button"
        className={styles.close}
        aria-label="Скрыть уведомление"
        onClick={() => dispatch(toastDismissed(toast.id))}
      >
        <FiX aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Response to every action. aria-live lets screen readers announce it too.
 * The stack is a popover: popovers live in the browser's top layer, so a toast
 * stays visible above an open modal (the day panel, forms). Re-showing it after
 * each change puts it above a dialog that was opened later.
 */
export function Toasts() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stack = ref.current;
    if (!stack || typeof stack.showPopover !== "function") return;
    if (stack.matches(":popover-open")) stack.hidePopover();
    if (toasts.length > 0) stack.showPopover();
  }, [toasts]);

  return (
    <div ref={ref} popover="manual" className={styles.stack} aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
