import type { WorkflowNodePosition } from "../../lib/dashboard-data";

type MinimapNode = {
  id: string;
  position: WorkflowNodePosition;
  selected: boolean;
  running: boolean;
  disabled: boolean;
};

type WorkflowCanvasMinimapProps = {
  canvasWidth: number;
  canvasHeight: number;
  viewportLeft: number;
  viewportTop: number;
  viewportWidth: number;
  viewportHeight: number;
  nodes: MinimapNode[];
  onJumpTo: (x: number, y: number) => void;
};

const MINIMAP_WIDTH = 208;
const MINIMAP_HEIGHT = 144;
const NODE_WIDTH = 22;
const NODE_HEIGHT = 12;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

export function WorkflowCanvasMinimap({
  canvasWidth,
  canvasHeight,
  viewportLeft,
  viewportTop,
  viewportWidth,
  viewportHeight,
  nodes,
  onJumpTo
}: WorkflowCanvasMinimapProps) {
  const scale = Math.min(
    MINIMAP_WIDTH / Math.max(canvasWidth, 1),
    MINIMAP_HEIGHT / Math.max(canvasHeight, 1)
  );
  const scaledWidth = Math.max(1, Math.round(canvasWidth * scale));
  const scaledHeight = Math.max(1, Math.round(canvasHeight * scale));
  const offsetX = (MINIMAP_WIDTH - scaledWidth) / 2;
  const offsetY = (MINIMAP_HEIGHT - scaledHeight) / 2;

  const viewportBox = {
    left: offsetX + viewportLeft * scale,
    top: offsetY + viewportTop * scale,
    width: Math.max(18, viewportWidth * scale),
    height: Math.max(18, viewportHeight * scale)
  };

  return (
    <div className="workflow-minimap">
      <div className="workflow-minimap-header">
        <span>画布小地图</span>
        <span className="workflow-minimap-meta">点击定位</span>
      </div>
      <button
        type="button"
        className="workflow-minimap-surface"
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const localX = event.clientX - rect.left - offsetX;
          const localY = event.clientY - rect.top - offsetY;
          const targetX = clamp(
            localX / scale - viewportWidth / 2,
            0,
            Math.max(0, canvasWidth - viewportWidth)
          );
          const targetY = clamp(
            localY / scale - viewportHeight / 2,
            0,
            Math.max(0, canvasHeight - viewportHeight)
          );
          onJumpTo(targetX, targetY);
        }}
      >
        <div
          className="workflow-minimap-board"
          style={{
            width: scaledWidth,
            height: scaledHeight,
            transform: `translate(${offsetX}px, ${offsetY}px)`
          }}
        >
          {nodes.map((node) => (
            <div
              key={node.id}
              className={[
                "workflow-minimap-node",
                node.selected ? "workflow-minimap-node-selected" : "",
                node.running ? "workflow-minimap-node-running" : "",
                node.disabled ? "workflow-minimap-node-disabled" : ""
              ]
                .filter(Boolean)
                .join(" ")}
              style={{
                left: node.position.x * scale,
                top: node.position.y * scale,
                width: NODE_WIDTH,
                height: NODE_HEIGHT
              }}
            />
          ))}
          <div
            className="workflow-minimap-viewport"
            style={{
              left: viewportBox.left - offsetX,
              top: viewportBox.top - offsetY,
              width: viewportBox.width,
              height: viewportBox.height
            }}
          />
        </div>
      </button>
    </div>
  );
}
