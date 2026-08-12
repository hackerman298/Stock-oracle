import { useCallback, useState, type ReactNode } from "react";

interface TipState {
  x: number;
  y: number;
  content: ReactNode;
}

/**
 * Shared hover layer for the charts. Tooltips enhance here — they never gate a
 * value. Everything in a tooltip is also in the table view below its chart.
 */
export function useTooltip() {
  const [tip, setTip] = useState<TipState | null>(null);

  const show = useCallback((event: { clientX: number; clientY: number }, content: ReactNode) => {
    setTip({ x: event.clientX, y: event.clientY, content });
  }, []);

  const hide = useCallback(() => setTip(null), []);

  const element = tip ? (
    <div
      className="tooltip"
      style={{
        left: Math.min(tip.x + 14, window.innerWidth - 280),
        top: Math.max(tip.y - 12, 8),
      }}
      role="tooltip"
    >
      {tip.content}
    </div>
  ) : null;

  return { show, hide, element };
}
