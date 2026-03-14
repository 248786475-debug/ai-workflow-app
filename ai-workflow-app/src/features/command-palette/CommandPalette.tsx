import { useEffect, useMemo, useState } from "react";
import {
  ActionButton,
  DashboardModal
} from "../../components/dashboard-primitives";
import { cn } from "../../lib/utils";

export type CommandPaletteItem = {
  id: string;
  title: string;
  subtitle: string;
  keywords?: string;
  shortcut?: string;
  tone?: "sky" | "emerald" | "amber" | "rose" | "slate";
  onSelect: () => void;
};

type CommandPaletteProps = {
  open: boolean;
  items: CommandPaletteItem[];
  onClose: () => void;
};

export function CommandPalette({
  open,
  items,
  onClose
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return items;
    }

    return items.filter((item) =>
      `${item.title}\n${item.subtitle}\n${item.keywords || ""}`
        .toLowerCase()
        .includes(normalized)
    );
  }, [items, query]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) =>
          filteredItems.length ? (current + 1) % filteredItems.length : 0
        );
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((current) =>
          filteredItems.length
            ? (current - 1 + filteredItems.length) % filteredItems.length
            : 0
        );
      }

      if (event.key === "Enter" && filteredItems[activeIndex]) {
        event.preventDefault();
        filteredItems[activeIndex].onSelect();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, filteredItems, onClose, open]);

  return (
    <DashboardModal
      open={open}
      title="命令面板"
      subtitle="输入页面、动作、模型、日志或运行等关键词，快速跳转和执行。"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        <input
          autoFocus
          className="dashboard-input"
          placeholder="例如：项目、流程、连接器、重新运行、日志"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
        />
        <div className="max-h-[420px] space-y-2 overflow-auto rounded-[1.7rem] border border-slate-200 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-slate-950/35">
          {filteredItems.length ? (
            filteredItems.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={cn(
                  "command-palette-result",
                  index === activeIndex && "command-palette-result-active"
                )}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => {
                  item.onSelect();
                  onClose();
                }}
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-950 dark:text-white">
                    {item.title}
                  </div>
                  <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {item.subtitle}
                  </div>
                </div>
                {item.shortcut ? (
                  <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300">
                    {item.shortcut}
                  </span>
                ) : null}
              </button>
            ))
          ) : (
            <div className="rounded-[1.4rem] border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-600 dark:border-white/10 dark:text-slate-300">
              没有匹配的命令，换个关键词试试。
            </div>
          )}
        </div>
        <div className="flex justify-end">
          <ActionButton size="sm" variant="ghost" onClick={onClose}>
            关闭
          </ActionButton>
        </div>
      </div>
    </DashboardModal>
  );
}
