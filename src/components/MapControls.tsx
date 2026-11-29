"use client";

import { Crosshair, LocateFixed, Maximize2, Minus, Plus } from "lucide-react";
import { cn } from "./ui";

export function MapControls({
  onZoomIn,
  onZoomOut,
  onRecenter,
  onLocate,
  onExpand,
  expanded,
}: {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
  onLocate: () => void;
  onExpand: () => void;
  expanded: boolean;
}) {
  const controlClass = "icon-button md:h-10 md:w-10";
  return (
    <div className="absolute left-4 top-4 z-30 flex flex-col gap-2">
      <div className="surface-card overflow-hidden">
        <button className={controlClass} onClick={onZoomIn} aria-label="تكبير الخريطة">
          <Plus size={18} />
        </button>
        <div className="h-px bg-line" />
        <button className={controlClass} onClick={onZoomOut} aria-label="تصغير الخريطة">
          <Minus size={18} />
        </button>
      </div>
      <button className={cn(controlClass, "surface-card")} onClick={onRecenter} aria-label="إعادة توسيط الخريطة">
        <Crosshair size={18} />
      </button>
      <button className={cn(controlClass, "surface-card")} onClick={onLocate} aria-label="تحديد موقعي عبر GPS">
        <LocateFixed size={18} />
      </button>
      <button className={cn(controlClass, "surface-card")} onClick={onExpand} aria-label={expanded ? "العودة للعرض المقسّم" : "توسيع الخريطة"}>
        <Maximize2 size={18} />
      </button>
    </div>
  );
}
