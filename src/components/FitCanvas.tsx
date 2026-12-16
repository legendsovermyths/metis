import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Hosts a fixed-size drawing inside a fluid column: scales it down to fit the
 * available width (never below `minScale`, never above 1) and scrolls
 * horizontally beyond that.
 */
export function FitCanvas({
  width,
  height,
  minScale = 0.72,
  className,
  children,
}: {
  width: number;
  height: number;
  minScale?: number;
  className?: string;
  children: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => setAvailable(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale =
    available == null || width <= 0 ? 1 : Math.min(1, Math.max(minScale, available / width));
  const scaledW = width * scale;
  const centered = available != null && scaledW < available;

  return (
    <div ref={hostRef} className={cn("relative w-full overflow-x-auto overflow-y-hidden", className)}>
      <div
        style={{
          width: scaledW,
          height: height * scale,
          marginLeft: centered ? (available! - scaledW) / 2 : 0,
        }}
      >
        <div
          style={{ width, height, transform: `scale(${scale})`, transformOrigin: "top left" }}
          className="relative"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
