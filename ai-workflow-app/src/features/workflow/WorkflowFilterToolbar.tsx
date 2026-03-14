import {
  ActionButton,
  StatusBadge
} from "../../components/dashboard-primitives";
import {
  buildWorkflowFilterChips,
  type WorkflowConnectorFilter,
  type WorkflowFilterState,
  type WorkflowStatusFilter
} from "./workflow-filters";

export function WorkflowFilterToolbar({
  filters,
  visibleCount,
  totalCount,
  onFiltersChange,
  onRemoveFilter,
  onClearFilters
}: {
  filters: WorkflowFilterState;
  visibleCount: number;
  totalCount: number;
  onFiltersChange: (patch: Partial<WorkflowFilterState>) => void;
  onRemoveFilter: (key: keyof WorkflowFilterState) => void;
  onClearFilters: () => void;
}) {
  const activeFilterChips = buildWorkflowFilterChips(filters);

  return (
    <div className="workflow-toolbar">
      <label className="workflow-toolbar-search">
        <span className="card-section-title">统一搜索与筛选</span>
        <input
          className="dashboard-input"
          value={filters.query}
          onChange={(event) => onFiltersChange({ query: event.target.value })}
          placeholder="搜索节点名、类型、模型、摘要或提示词"
        />
      </label>
      <label className="workflow-toolbar-filter">
        <span className="card-section-title">状态筛选</span>
        <select
          className="dashboard-input"
          value={filters.status}
          onChange={(event) =>
            onFiltersChange({
              status: event.target.value as WorkflowStatusFilter
            })
          }
        >
          <option value="all">全部状态</option>
          <option value="idle">未开始</option>
          <option value="running">运行中</option>
          <option value="pending">待审核</option>
          <option value="blocked">阻塞</option>
          <option value="manual">待手动</option>
          <option value="complete">已完成</option>
          <option value="disabled">已停用</option>
        </select>
      </label>
      <label className="workflow-toolbar-filter">
        <span className="card-section-title">连接器筛选</span>
        <select
          className="dashboard-input"
          value={filters.connector}
          onChange={(event) =>
            onFiltersChange({
              connector: event.target.value as WorkflowConnectorFilter
            })
          }
        >
          <option value="all">全部连接器</option>
          <option value="openai">OpenAI</option>
          <option value="gemini">Gemini</option>
          <option value="image">图片生成</option>
          <option value="browser">浏览器自动化</option>
          <option value="manual">人工审核</option>
          <option value="workspace">本地工作区</option>
        </select>
      </label>
      <div className="workflow-toolbar-summary">
        <StatusBadge tone="slate">
          当前显示 {visibleCount}/{totalCount}
        </StatusBadge>
        {activeFilterChips.length ? (
          <div className="workflow-toolbar-chips">
            {activeFilterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className="workflow-filter-chip"
                onClick={() => onRemoveFilter(chip.id)}
              >
                <span>{chip.label}</span>
                <span aria-hidden>×</span>
              </button>
            ))}
          </div>
        ) : null}
        {activeFilterChips.length ? (
          <ActionButton size="sm" variant="ghost" onClick={onClearFilters}>
            清空筛选
          </ActionButton>
        ) : null}
      </div>
    </div>
  );
}
