import {
  type ButtonHTMLAttributes,
  type PropsWithChildren,
  type ReactNode,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { cn } from "../lib/utils";

type ActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "blue" | "emerald" | "ghost" | "slate";
  size?: "sm" | "md";
  loading?: boolean;
  icon?: ReactNode;
};

export function ActionButton({
  children,
  className,
  variant = "blue",
  size = "md",
  loading = false,
  icon,
  disabled,
  type = "button",
  ...rest
}: ActionButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "btn-flat inline-flex items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition duration-200",
        size === "sm" ? "h-10 px-4" : "h-11 px-5",
        variant === "blue" && "btn-flat-blue",
        variant === "emerald" && "btn-flat-emerald",
        variant === "ghost" && "btn-flat-ghost",
        variant === "slate" && "btn-flat-slate",
        loading && "relative overflow-hidden",
        className
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <span className="dashboard-spinner" aria-hidden /> : icon}
      <span>{children}</span>
      {loading ? <span className="dashboard-shine" aria-hidden /> : null}
    </button>
  );
}

export function DashboardFrame({
  sidebar,
  header,
  children,
  sidebarOpen = false,
  onCloseSidebar,
  sidebarCollapsed = false
}: PropsWithChildren<{
  sidebar: ReactNode;
  header: ReactNode;
  sidebarOpen?: boolean;
  onCloseSidebar?: () => void;
  sidebarCollapsed?: boolean;
}>) {
  return (
    <div
      className={cn(
        "dashboard-shell",
        sidebarCollapsed && "dashboard-shell-collapsed"
      )}
    >
      <button
        type="button"
        aria-label="关闭侧边栏"
        className={cn("dashboard-sidebar-backdrop", sidebarOpen && "is-open")}
        onClick={onCloseSidebar}
      />
      <aside
        className={cn(
          "dashboard-sidebar",
          sidebarOpen && "dashboard-sidebar-open",
          sidebarCollapsed && "dashboard-sidebar-collapsed"
        )}
      >
        {sidebar}
      </aside>
      <div className="dashboard-main">
        <header className="dashboard-header">{header}</header>
        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}

export function Card({
  title,
  subtitle,
  actions,
  className,
  children
}: PropsWithChildren<{
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}>) {
  return (
    <section className={cn("card", className)}>
      {(title || subtitle || actions) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            {title ? (
              <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                {title}
              </h3>
            ) : null}
            {subtitle ? (
              <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
                {subtitle}
              </p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          ) : null}
        </div>
      )}
      {children}
    </section>
  );
}

export function MetricCard({
  label,
  value,
  meta
}: {
  label: string;
  value: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <article className="metric-card">
      <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <strong className="text-3xl font-black tracking-tight text-slate-950 dark:text-white">
        {value}
      </strong>
      {meta ? (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {meta}
        </span>
      ) : null}
    </article>
  );
}

export function SectionPill({
  active,
  children,
  onClick
}: PropsWithChildren<{ active?: boolean; onClick?: () => void }>) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-4 py-2 text-sm font-medium transition",
        active
          ? "border-dashboard-300 bg-dashboard-100 text-dashboard-900 dark:border-dashboard-500/60 dark:bg-dashboard-500/15 dark:text-dashboard-100"
          : "border-slate-200 bg-white/70 text-slate-600 hover:border-dashboard-200 hover:text-slate-950 dark:border-white/10 dark:bg-slate-950/35 dark:text-slate-300 dark:hover:text-white"
      )}
    >
      {children}
    </button>
  );
}

export function StatusBadge({
  tone,
  children,
  icon
}: PropsWithChildren<{
  tone: "sky" | "emerald" | "amber" | "rose" | "slate";
  icon?: ReactNode;
}>) {
  const tones = {
    sky: "border-dashboard-300 bg-dashboard-100 text-dashboard-900 dark:border-dashboard-500/40 dark:bg-dashboard-500/15 dark:text-dashboard-100",
    emerald:
      "border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-100",
    amber:
      "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100",
    rose: "border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-100",
    slate:
      "border-slate-200 bg-slate-100 text-slate-700 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
  };
  const toneIcon = {
    sky: "●",
    emerald: "●",
    amber: "●",
    rose: "●",
    slate: "●"
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
        tones[tone]
      )}
    >
      <span aria-hidden className="text-[9px] leading-none opacity-80">
        {icon || toneIcon[tone]}
      </span>
      {children}
    </span>
  );
}

export function DefinitionList({
  items
}: {
  items: Array<{ label: string; value: ReactNode }>;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.label}
          className="sub-window flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
        >
          <span className="text-slate-600 dark:text-slate-300">
            {item.label}
          </span>
          <strong className="text-right font-semibold text-slate-900 dark:text-white">
            {item.value}
          </strong>
        </div>
      ))}
    </div>
  );
}

export function EmptyPanel({
  title,
  description,
  actionLabel,
  onAction,
  icon = "◌",
  className
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[1.75rem] border border-dashed border-slate-200 bg-white/55 px-6 py-12 text-center dark:border-white/10 dark:bg-slate-950/25",
        className
      )}
    >
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-lg text-slate-500 shadow-sm dark:border-white/10 dark:bg-slate-900/65 dark:text-slate-300">
        {icon}
      </div>
      <div className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
        {title}
      </div>
      {description ? (
        <div className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-300">
          {description}
        </div>
      ) : null}
      {actionLabel && onAction ? (
        <div className="mt-5">
          <ActionButton size="sm" onClick={onAction}>
            {actionLabel}
          </ActionButton>
        </div>
      ) : null}
    </div>
  );
}

export function DashboardModal({
  open,
  title,
  subtitle,
  width = "max-w-3xl",
  onClose,
  footer,
  children
}: PropsWithChildren<{
  open: boolean;
  title: string;
  subtitle?: string;
  width?: string;
  onClose: () => void;
  footer?: ReactNode;
}>) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/55 px-4 py-10 backdrop-blur-md">
      <div
        className={cn(
          "w-full rounded-[2rem] border border-white/40 bg-white/90 p-6 shadow-dashboard dark:border-white/10 dark:bg-slate-950/90",
          width
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-slate-950 dark:text-white">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            ) : null}
          </div>
          <ActionButton variant="ghost" size="sm" onClick={onClose}>
            关闭
          </ActionButton>
        </div>
        <div>{children}</div>
        {footer ? (
          <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}

export function ToastStack({
  toasts
}: {
  toasts: Array<{ id: string; tone: "info" | "warn"; message: string }>;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-3 px-4">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            "pointer-events-auto animate-toast-in rounded-2xl border px-4 py-3 text-sm font-medium shadow-card backdrop-blur",
            toast.tone === "warn"
              ? "border-amber-200 bg-amber-50/90 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
              : "border-dashboard-200 bg-white/90 text-slate-900 dark:border-dashboard-500/30 dark:bg-slate-900/90 dark:text-slate-100"
          )}
        >
          {toast.message}
        </div>
      ))}
    </div>
  );
}

type SearchableSelectOption = {
  value: string;
  label: string;
  meta?: ReactNode;
  keywords?: string;
};

export function SearchableSelect({
  value,
  options,
  placeholder = "搜索并选择",
  emptyText = "没有匹配结果",
  onChange,
  disabled
}: {
  value: string;
  options: SearchableSelectOption[];
  placeholder?: string;
  emptyText?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selectedOption =
    options.find((option) => option.value === value) || null;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(selectedOption?.label || value || "");
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    if (!open) {
      setQuery(selectedOption?.label || value || "");
    }
  }, [open, selectedOption?.label, value]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const filteredOptions = useMemo(() => {
    if (!normalizedQuery) {
      return options;
    }
    return options.filter((option) => {
      const haystack =
        `${option.label}\n${option.value}\n${String(option.meta || "")}\n${option.keywords || ""}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery, options]);

  return (
    <div ref={rootRef} className="searchable-select">
      <div className="relative">
        <input
          className="dashboard-input pr-12"
          value={open ? query : selectedOption?.label || value || ""}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={() => {
            if (!disabled) {
              setOpen(true);
            }
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            if (!open) {
              setOpen(true);
            }
          }}
        />
        <button
          type="button"
          className="absolute inset-y-2 right-2 rounded-xl border border-slate-200 bg-white/90 px-3 text-xs font-semibold text-slate-600 transition hover:border-dashboard-300 hover:text-slate-950 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:border-dashboard-500 dark:hover:text-white"
          disabled={disabled}
          onClick={() => setOpen((current) => !current)}
        >
          搜索
        </button>
      </div>

      {open ? (
        <div className="searchable-select-menu">
          {filteredOptions.length ? (
            filteredOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={cn(
                  "searchable-select-option",
                  option.value === value && "searchable-select-option-active"
                )}
                onClick={() => {
                  onChange(option.value);
                  setQuery(option.label);
                  setOpen(false);
                }}
              >
                <span className="font-semibold text-slate-900 dark:text-white">
                  {option.label}
                </span>
                {option.meta ? (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {option.meta}
                  </span>
                ) : null}
              </button>
            ))
          ) : (
            <div className="searchable-select-empty">{emptyText}</div>
          )}
        </div>
      ) : null}
    </div>
  );
}
