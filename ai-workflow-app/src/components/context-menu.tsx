import { useEffect, useMemo } from "react";
import { cn } from "../lib/utils";

export type ContextMenuItem = {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
  meta?: string;
};

type ContextMenuProps = {
  open: boolean;
  title?: string;
  position: { x: number; y: number } | null;
  items: ContextMenuItem[];
  onClose: () => void;
};

export function ContextMenu({
  open,
  title,
  position,
  items,
  onClose
}: ContextMenuProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeydown);
    return () => {
      window.removeEventListener("keydown", handleKeydown);
    };
  }, [onClose, open]);

  const safePosition = useMemo(() => {
    if (!position || typeof window === "undefined") {
      return null;
    }

    return {
      left: Math.max(12, Math.min(position.x, window.innerWidth - 280)),
      top: Math.max(12, Math.min(position.y, window.innerHeight - 320))
    };
  }, [position]);

  if (!open || !safePosition || !items.length) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        aria-label="关闭右键菜单"
        className="context-menu-backdrop"
        onClick={onClose}
      />
      <div
        className="context-menu-panel"
        style={safePosition}
        onClick={(event) => event.stopPropagation()}
      >
        {title ? <div className="context-menu-title">{title}</div> : null}
        <div className="space-y-1">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              className={cn(
                "context-menu-item",
                item.destructive && "context-menu-item-destructive"
              )}
              onClick={() => {
                item.onSelect();
                onClose();
              }}
            >
              <span>{item.label}</span>
              {item.meta ? (
                <span className="context-menu-meta">{item.meta}</span>
              ) : null}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
