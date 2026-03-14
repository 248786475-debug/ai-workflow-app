/**
 * 产出和资源辅助函数
 * 从 App.tsx 提取的纯函数
 */

import type { Asset, OutputArtifact, WorkflowNode } from "../lib/dashboard-data";

/**
 * 判断是否为图片类型
 */
export function looksLikeImage(
  mimeType?: string | null,
  publicUrl?: string | null
): boolean {
  if (
    String(mimeType || "")
      .toLowerCase()
      .startsWith("image/")
  ) {
    return true;
  }
  return /\.(avif|gif|jpe?g|png|svg|webp)$/i.test(String(publicUrl || ""));
}

/**
 * 根据 MIME 类型和 URL 推断产出类型
 */
export function inferOutputTypeFromArtifact(
  mimeType?: string | null,
  publicUrl?: string | null
): OutputArtifact["type"] {
  const normalized = String(mimeType || "").toLowerCase();
  if (normalized.startsWith("image/")) {
    return "image";
  }
  if (normalized.startsWith("video/")) {
    return "video";
  }
  if (normalized.startsWith("text/")) {
    return "text";
  }
  if (looksLikeImage(mimeType, publicUrl)) {
    return "image";
  }
  if (/\.(m4v|mov|mp4|webm)$/i.test(String(publicUrl || ""))) {
    return "video";
  }
  return normalized ? "file" : "text";
}

/**
 * 获取产出的引用描述
 */
export function describeOutputReference(
  output: OutputArtifact | null,
  fallback: string
): string {
  return output?.publicUrl || output?.storedPath || output?.summary || fallback;
}

/**
 * 连接文本块，自动过滤空值
 */
export function joinTextBlocks(
  sections: Array<string | null | undefined>
): string {
  return sections
    .map((section) => String(section || "").trim())
    .filter(Boolean)
    .join("\n\n");
}

/**
 * 构建资源文件列表文本
 */
export function buildAssetLines(assets: Asset[]): string[] {
  if (!assets.length) {
    return ["暂无参考文件。"];
  }
  return assets.map((asset, index) => {
    const location = asset.storedPath || asset.publicUrl || "";
    return location
      ? `${index + 1}. ${asset.name} -> ${location}`
      : `${index + 1}. ${asset.name}`;
  });
}

/**
 * 去重合并多个资源组
 */
export function dedupeAssets(groups: Asset[][]): Asset[] {
  const seen = new Set<string>();
  const merged: Asset[] = [];
  groups.forEach((group) => {
    group.forEach((asset) => {
      const key = String(
        asset.id || asset.publicUrl || asset.storedPath || asset.name || ""
      ).trim();
      if (!key || seen.has(key)) {
        return;
      }
      seen.add(key);
      merged.push(asset);
    });
  });
  return merged;
}

/**
 * 构建节点需求块文本
 */
export function nodeRequirementBlock(
  node: WorkflowNode,
  label: string
): string {
  const value = String(node.prompt || "").trim();
  return value ? `${label}：\n${value}` : "";
}

/**
 * 判断是否为视频类型
 */
export function looksLikeVideo(
  mimeType?: string | null,
  publicUrl?: string | null
): boolean {
  if (
    String(mimeType || "")
      .toLowerCase()
      .startsWith("video/")
  ) {
    return true;
  }
  return /\.(m4v|mov|mp4|webm)$/i.test(String(publicUrl || ""));
}
