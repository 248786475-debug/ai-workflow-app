import type { PageId, Project } from "../../lib/dashboard-data";
import type { CommandPaletteItem } from "./CommandPalette";

type BuildCommandPaletteItemsOptions = {
  project: Project | null;
  onNavigateToPage: (page: PageId) => void;
  onOpenCurrentProjectWorkflow: () => void;
  onOpenCreateProject: () => void;
  onRunWorkflow: () => void;
  onOpenSettings: () => void;
  onWarnNoProject: () => void;
};

export function buildCommandPaletteItems({
  project,
  onNavigateToPage,
  onOpenCurrentProjectWorkflow,
  onOpenCreateProject,
  onRunWorkflow,
  onOpenSettings,
  onWarnNoProject
}: BuildCommandPaletteItemsOptions): CommandPaletteItem[] {
  return [
    {
      id: "nav-projects",
      title: "打开项目列表",
      subtitle: "回到项目首页，查看或新建项目",
      keywords: "项目 首页 项目列表 新建",
      shortcut: "Ctrl/Cmd+1",
      onSelect: () => onNavigateToPage("projects")
    },
    {
      id: "nav-workflow",
      title: "打开流程工作台",
      subtitle: project ? `进入 ${project.name} 的流程页` : "进入当前项目的流程页",
      keywords: "流程 工作台 workflow 节点",
      shortcut: "Ctrl/Cmd+2",
      onSelect: () => onOpenCurrentProjectWorkflow()
    },
    {
      id: "nav-assets",
      title: "打开素材库",
      subtitle: "查看和上传项目素材",
      keywords: "素材 文件 参考图 上传",
      shortcut: "Ctrl/Cmd+3",
      onSelect: () => onNavigateToPage("assets")
    },
    {
      id: "nav-outputs",
      title: "打开产出审查",
      subtitle: "查看文本、图片、视频和导出文件",
      keywords: "产出 输出 结果 视频 图片",
      shortcut: "Ctrl/Cmd+4",
      onSelect: () => onNavigateToPage("outputs")
    },
    {
      id: "nav-connectors",
      title: "打开连接器页",
      subtitle: "检查 OpenAI、Gemini 和浏览器目标",
      keywords: "连接器 模型 网关 Base URL",
      shortcut: "Ctrl/Cmd+5",
      onSelect: () => onNavigateToPage("connectors")
    },
    {
      id: "action-new-project",
      title: "新建项目",
      subtitle: "创建一个新的本地工作流项目",
      keywords: "创建 项目 模板",
      shortcut: "N",
      onSelect: () => onOpenCreateProject()
    },
    {
      id: "action-run-workflow",
      title: "运行起点后续",
      subtitle: project ? `从 ${project.name} 当前起点继续运行` : "运行当前项目流程",
      keywords: "运行 执行 开始",
      shortcut: "Ctrl/Cmd+Shift+R",
      onSelect: () => {
        if (project) {
          onRunWorkflow();
        } else {
          onWarnNoProject();
        }
      }
    },
    {
      id: "action-open-settings",
      title: "打开设置",
      subtitle: "查看本地运行配置和浏览器执行参数",
      keywords: "设置 浏览器 本地 运行",
      onSelect: () => onOpenSettings()
    }
  ];
}
