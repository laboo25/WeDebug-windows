import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { findNavEntry, NAV_GROUPS } from '../../registry/navGroups';
import { Icon } from '../ui';

export interface DockPosition {
  x: number;
  y: number;
}

export interface FloatingDockProps {
  activeModuleId: string;
  isHighlighted?: boolean;
  onSelectModule: (moduleId: string) => void;
  position: DockPosition;
  onPositionChange: (pos: DockPosition) => void;
  minimized: boolean;
  onToggleMinimized: () => void;
  containerRef: RefObject<HTMLElement | null>;
}

const EDGE_MARGIN = 8;
const BASE_BOTTOM = 12;

function DockTooltip({ label }: { label: string }) {
  return (
    <span
      role="tooltip"
      className="wd-dock-tooltip pointer-events-none absolute bottom-[40px] left-1/2 z-50 -translate-x-1/2 opacity-0 transition-opacity duration-100 group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {label}
    </span>
  );
}

/**
 * Floating bottom dock (compact standard size):
 * - 30x30 buttons, 15px outline Remix Icons, 40px total dock height
 * - Centered 12px from bottom, draggable via grip (pointer capture + arrow keys + double-click reset)
 * - Always clamped 8px inside container bounds via stable ref-backed ResizeObserver
 */
export function FloatingDock({
  activeModuleId,
  isHighlighted = true,
  onSelectModule,
  position,
  onPositionChange,
  minimized,
  onToggleMinimized,
  containerRef,
}: FloatingDockProps) {
  const dockRef = useRef<HTMLElement | null>(null);
  const positionRef = useRef<DockPosition>(position);
  positionRef.current = position;
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const clampPosition = useCallback(
    (raw: DockPosition): DockPosition => {
      const container = containerRef.current;
      const dock = dockRef.current;
      if (!container || !dock) return raw;

      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const dw = dock.offsetWidth;
      const dh = dock.offsetHeight;

      const maxOffsetX = Math.max(0, (cw - dw) / 2 - EDGE_MARGIN);
      const minOffsetY = -Math.max(0, ch - dh - BASE_BOTTOM - EDGE_MARGIN);
      const maxOffsetY = Math.max(0, BASE_BOTTOM - EDGE_MARGIN);

      return {
        x: Math.round(Math.min(maxOffsetX, Math.max(-maxOffsetX, raw.x))),
        y: Math.round(Math.min(maxOffsetY, Math.max(minOffsetY, raw.y))),
      };
    },
    [containerRef],
  );

  // Re-clamp on expand/minimize
  useLayoutEffect(() => {
    const current = positionRef.current;
    const clamped = clampPosition(current);
    if (clamped.x !== current.x || clamped.y !== current.y) {
      onPositionChange(clamped);
    }
  }, [clampPosition, minimized, onPositionChange]);

  // Keep a single persistent ResizeObserver for smooth resize clamping without teardown churn
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const current = positionRef.current;
      const clamped = clampPosition(current);
      if (clamped.x !== current.x || clamped.y !== current.y) {
        onPositionChange(clamped);
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [clampPosition, containerRef, onPositionChange]);

  const handleGripPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
    };
    setIsDragging(true);
  };

  const handleGripPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const next = clampPosition({
      x: drag.originX + (e.clientX - drag.startX),
      y: drag.originY + (e.clientY - drag.startY),
    });
    onPositionChange(next);
  };

  const handleGripPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
      setIsDragging(false);
    }
  };

  const handleGripKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const step = 16;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else if (e.key === 'Home') {
      e.preventDefault();
      onPositionChange({ x: 0, y: 0 });
      return;
    } else {
      return;
    }
    e.preventDefault();
    onPositionChange(clampPosition({ x: position.x + dx, y: position.y + dy }));
  };

  const activeEntry = findNavEntry(activeModuleId);

  return (
    <nav
      ref={dockRef}
      aria-label="Floating tool dock"
      style={{
        transform: `translate(calc(-50% + ${position.x}px), ${position.y}px)`,
      }}
      className="wd-dock-shadow absolute bottom-[12px] left-1/2 z-40 flex w-max max-w-[calc(100%-16px)] flex-wrap items-center gap-[2px] rounded-[11px] border border-[var(--line)] bg-[var(--side)] p-[4px] select-none"
    >
      {/* Drag Grip Handle (18x30, 6-dot Remix Icon) */}
      <button
        type="button"
        aria-label="Move dock (drag, arrow keys, or double-click to reset)"
        title="Drag to move dock (double-click to reset)"
        onPointerDown={handleGripPointerDown}
        onPointerMove={handleGripPointerMove}
        onPointerUp={handleGripPointerUp}
        onPointerCancel={handleGripPointerUp}
        onDoubleClick={() => onPositionChange({ x: 0, y: 0 })}
        onKeyDown={handleGripKeyDown}
        className={`wd-focus group relative inline-flex h-[30px] w-[18px] shrink-0 touch-none items-center justify-center rounded-[7px] text-[var(--muted)] transition-colors hover:bg-[var(--wd-bg-win-hover)] hover:text-[var(--text)] ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <Icon name="grip" size="xs" className="text-[13px]" />
        <DockTooltip label="Drag dock (double-click resets)" />
      </button>

      {minimized ? (
        <button
          type="button"
          onClick={onToggleMinimized}
          aria-label={`Expand dock (${activeEntry.label} active)`}
          aria-pressed="true"
          className="wd-focus group relative inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] bg-[var(--sel)] text-[var(--accent)] transition-colors hover:bg-[var(--wd-bg-win-hover)]"
        >
          <Icon name={activeEntry.icon} size="sm" className="text-[15px]" />
          <DockTooltip label={`Expand dock · ${activeEntry.label}`} />
        </button>
      ) : (
        <>
          {NAV_GROUPS.map((group) => (
            <Fragment key={group.label}>
              <div className="flex items-center gap-[2px]">
                {group.items.map((item) => {
                  const isActive = isHighlighted && item.id === activeModuleId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectModule(item.id)}
                      aria-label={item.label}
                      aria-pressed={isActive}
                      className={`wd-focus group relative inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] transition-colors duration-100 ${
                        isActive
                          ? 'bg-[var(--sel)] text-[var(--accent)]'
                          : 'bg-transparent text-[var(--text)] hover:bg-[var(--wd-bg-win-hover)]'
                      }`}
                    >
                      <Icon name={item.icon} size="sm" className="text-[15px]" />
                      <DockTooltip label={item.label} />
                    </button>
                  );
                })}
              </div>
              <span
                aria-hidden="true"
                className="mx-[3px] h-[18px] w-[1px] shrink-0 bg-[var(--line)]"
              />
            </Fragment>
          ))}

          {/* Minimize Dock Button */}
          <button
            type="button"
            onClick={onToggleMinimized}
            aria-label="Minimize dock"
            className="wd-focus group relative inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] bg-transparent text-[var(--text)] transition-colors duration-100 hover:bg-[var(--wd-bg-win-hover)]"
          >
            <Icon name="window-minimize" size="sm" className="text-[15px]" />
            <DockTooltip label="Minimize dock" />
          </button>
        </>
      )}
    </nav>
  );
}
