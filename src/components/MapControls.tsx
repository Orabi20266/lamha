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
  const controlClass =
    "grid h-9 w-9 place-items-center bg-white text-navy-800 shadow-sm transition-[transform,background-color] duration-300 ease-lamha hover:bg-emerald-50 hover:text-emerald-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:h-10 md:w-10";
  return (
    <div className="absolute left-4 top-4 z-30 flex flex-col gap-2">
      <div className="overflow-hidden rounded-xl">
        <button className={controlClass} onClick={onZoomIn} aria-label="تكبير الخريطة">
          <Plus size={18} />
        </button>
        <div className="h-px bg-slate-200" />
        <button className={controlClass} onClick={onZoomOut} aria-label="تصغير الخريطة">
          <Minus size={18} />
        </button>
      </div>
      <button className={cn(controlClass, "rounded-xl")} onClick={onRecenter} aria-label="إعادة توسيط الخريطة">
        <Crosshair size={18} />
      </button>
      <button className={cn(controlClass, "rounded-xl")} onClick={onLocate} aria-label="تحديد موقعي عبر GPS">
        <LocateFixed size={18} />
      </button>
      <button className={cn(controlClass, "rounded-xl")} onClick={onExpand} aria-label={expanded ? "العودة للعرض المقسّم" : "توسيع الخريطة"}>
        <Maximize2 size={18} />
      </button>
    </div>
  );
}
