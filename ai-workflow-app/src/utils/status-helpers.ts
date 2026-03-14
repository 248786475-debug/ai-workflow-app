/**
 * 状态标签和颜色辅助函数
 * 从 App.tsx 提取的纯函数
 */

import type { RuntimeStatus } from "../lib/dashboard-data";
import {
  LEVEL_LABELS,
  OUTPUT_FILTER_LABELS,
  STATUS_LABELS
} from "../lib/dashboard-data";

export type Tone = "sky" | "emerald" | "amber" | "rose" | "slate";

/**
 * 根据状态获取对应的颜色主题
 */
export function statusTone(status?: string): Tone {
  if (
    status === "healthy" ||
    status === "complete" ||
    status === "completed" ||
    status === "active"
  ) {
    return "emerald";
  }
  if (status === "cancelled") {
    return "slate";
  }
  if (
    status === "warning" ||
    status === "pending" ||
    status === "manual" ||
    status === "waiting-approval" ||
    status === "waiting-manual" ||
    status === "needs-fix"
  ) {
    return "amber";
  }
  if (status === "blocked" || status === "failed") {
    return "rose";
  }
  if (status === "running") {
    return "sky";
  }
  return "slate";
}

/**
 * 获取状态的中文标签
 */
export function labelForStatus(status?: string): string {
  return status ? STATUS_LABELS[status] || status : "未知";
}

/**
 * 获取日志级别的中文标签
 */
export function labelForLevel(level?: string): string {
  return level ? LEVEL_LABELS[level] || level : "信息";
}

/**
 * 获取产出类型的中文标签
 */
export function outputTypeLabel(type?: string): string {
  return type ? OUTPUT_FILTER_LABELS[type] || type : "未知";
}

/**
 * 获取后端状态的中文标签
 */
export function backendStatusLabel(status: RuntimeStatus): string {
  if (status === "ready") {
    return "后端已连接";
  }
  if (status === "loading") {
    return "后端加载中";
  }
  return "后端离线";
}

/**
 * 根据后端状态获取对应的颜色主题
 */
export function toneForBackendStatus(status: RuntimeStatus): Tone {
  if (status === "ready") {
    return "emerald";
  }
  if (status === "loading") {
    return "sky";
  }
  return "amber";
}

/**
 * 获取浏览器目标验证状态的标签
 */
export function browserTargetVerificationLabel(
  verificationState?: string,
  verificationMode?: string
): string {
  if (verificationState === "verified") {
    if (verificationMode === "automatic") {
      return "已验证·自动";
    }
    if (verificationMode === "assisted") {
      return "已验证·半自动";
    }
    return "已验证·手动";
  }
  if (verificationState === "template") {
    return "模板";
  }
  return "待校验";
}

/**
 * 根据浏览器目标验证状态获取颜色主题
 */
export function browserTargetVerificationTone(
  verificationState?: string
): Tone {
  if (verificationState === "verified") {
    return "emerald";
  }
  if (verificationState === "template") {
    return "slate";
  }
  return "amber";
}
