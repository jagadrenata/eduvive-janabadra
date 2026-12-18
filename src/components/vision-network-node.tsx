"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { cn } from "@/lib/utils";
import { VISION_HORIZON_META, type VisionHorizon } from "@/lib/vision-map";

export type VisionNodeData = {
  code: string;
  name: string;
  horizon: VisionHorizon;
  selected: boolean;
};

export type VisionFlowNode = Node<VisionNodeData, "vision">;

function VisionNetworkNode({ data }: NodeProps<VisionFlowNode>) {
  const meta = VISION_HORIZON_META[data.horizon];

  return (
    <div
      className={cn(
        "flex h-[70px] w-[190px] flex-col overflow-hidden rounded-[10px] border bg-card px-[13px] py-2.5 text-left shadow-sm transition-colors",
        data.selected ? "border-primary ring-2 ring-primary/30" : "border-border",
      )}
      style={{ borderLeft: `3px solid ${meta.color}` }}
    >
      <div className="text-[10px] font-bold leading-none tracking-wide" style={{ color: meta.color }}>
        {data.code}
      </div>
      <div className="mt-1.5 line-clamp-2 break-words text-[13px] leading-[1.35] text-card-foreground">
        {data.name || "(tanpa nama)"}
      </div>

      {/* Handle disembunyikan: relasi diatur lewat panel checkbox, bukan drag antar-handle. */}
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}

export default memo(VisionNetworkNode);
