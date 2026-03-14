import { ActionButton } from "../../components/dashboard-primitives";

export function WorkflowNodeEditorShell({
  prompt,
  output,
  nodeCanEditOutput,
  onCopyText,
  onPromptChange,
  onOutputChange,
  onOutputBlur
}: {
  prompt: string;
  output: string;
  nodeCanEditOutput: boolean;
  onCopyText: (value: string, successMessage: string) => void | Promise<void>;
  onPromptChange: (value: string) => void;
  onOutputChange: (value: string) => void;
  onOutputBlur: (value: string) => void;
}) {
  return (
    <div className="workspace-card p-5">
      <div className="editor-shell">
        <div className="editor-pane">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-base font-bold text-slate-950 dark:text-white">
                需求输入 / 提示词要求
              </div>
              <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                这里写当前节点要额外满足的要求，运行时会直接带入本节点。
              </div>
            </div>
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() => void onCopyText(prompt, "节点要求已复制。")}
            >
              复制
            </ActionButton>
          </div>
          <textarea
            className="dashboard-textarea editor-textarea mt-4"
            value={prompt}
            onChange={(event) => onPromptChange(event.target.value)}
            placeholder="例如：参考这张包装图，生成一张九宫格分镜图，主镜头保持俯拍，保留金属反光和暖金色氛围。"
          />
        </div>

        <div className="editor-pane">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-base font-bold text-slate-950 dark:text-white">
                输出结果 / 下游输入
              </div>
              <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {nodeCanEditOutput
                  ? "你可以直接修改这里的文本，下一步会读取你的修改版。"
                  : "这里展示当前节点最新的输出说明或任务单。"}
              </div>
            </div>
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() => void onCopyText(output, "节点输出已复制。")}
            >
              复制
            </ActionButton>
          </div>
          <textarea
            className="dashboard-textarea editor-textarea mt-4"
            value={output}
            readOnly={!nodeCanEditOutput}
            onChange={(event) => onOutputChange(event.target.value)}
            onBlur={(event) => onOutputBlur(event.currentTarget.value)}
            placeholder={
              nodeCanEditOutput
                ? "本节点生成的提示词、脚本或审核文本会显示在这里，也可以手动修改。"
                : "运行后这里会显示结果说明。"
            }
          />
        </div>
      </div>
    </div>
  );
}
