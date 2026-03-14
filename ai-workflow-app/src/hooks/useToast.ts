/**
 * Toast 通知系统 Hook
 * 从 App.tsx 提取
 */

import { useCallback, useRef, useState } from "react";

type ToastItem = {
  id: string;
  tone: "info" | "warn";
  message: string;
};

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  const pushToast = useCallback(
    (message: string, tone: "info" | "warn" = "info") => {
      const id = `toast-${Math.random().toString(36).slice(2, 9)}`;
      setToasts((prev) => [...prev, { id, tone, message }]);
      const timerId = window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
        toastTimersRef.current.delete(id);
      }, 3200);
      toastTimersRef.current.set(id, timerId);
    },
    []
  );

  const clearToasts = useCallback(() => {
    toastTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    toastTimersRef.current.clear();
    setToasts([]);
  }, []);

  const copyTextToClipboard = useCallback(
    async (text: string, successMessage: string) => {
      const value = String(text || "").trim();
      if (!value) {
        pushToast("当前没有可复制的内容。", "warn");
        return;
      }
      try {
        await navigator.clipboard.writeText(value);
        pushToast(successMessage);
      } catch {
        pushToast("复制失败，请检查浏览器剪贴板权限。", "warn");
      }
    },
    [pushToast]
  );

  return {
    toasts,
    pushToast,
    clearToasts,
    copyTextToClipboard
  };
}

export type { ToastItem };
