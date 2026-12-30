import { type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import type { NavLayoutMode } from '../../registry/navGroups';
import { Icon, type IconName } from '../ui';

export interface FloatingDevToolsProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  navMode: NavLayoutMode;
  containerRef: RefObject<HTMLElement | null>;
  isPickMode: boolean;
  onTogglePickMode: () => void;
  onDockSplit: () => void;
  onClose: () => void;
  children: ReactNode;
}

const DEFAULT_WIDTH = 820;
const DEFAULT_HEIGHT = 460;
const MIN_WIDTH = 360;
const MIN_HEIGHT = 240;
const EDGE_PAD = 12;

/**
 * Polished relative Inspector Popup Modal anchored inside the preview workspace.
 * - Opens cleanly above the Floating Bottom Dock (or centered over preview in Sidebar mode)
 * - Draggable header (double-click resets position) & corner resize handle
 * - One-click switch to Split View or Close back to unobstructed preview
 */
export function FloatingDevTools({
  title,
  subtitle,
  icon = 'overview',
  navMode,
  containerRef,
  isPickMode,
  onTogglePickMode,
  onDockSplit,
  onClose,
  children,
}: FloatingDevToolsProps) {
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [size, setSize] = useState<{ w: number; h: number }>({ w: DEFAULT_WIDTH, h: DEFAULT_HEIGHT });
  const [collapsed, setCollapsed] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const resizeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const [bounds, setBounds] = useState<{ w: number; h: number }>({ w: 1200, h: 680 });

  const syncBounds = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    setBounds({ w: el.clientWidth, h: el.clientHeight });
  }, [containerRef]);

  useEffect(() => {
    syncBounds();
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncBounds);
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef, syncBounds]);

  // Close popup on Escape key for fast preview inspection flow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const topClearance = 46;
  const dockClearance = navMode === 'dock' ? 64 : 18;
  const maxWidth = Math.max(MIN_WIDTH, bounds.w - EDGE_PAD * 2);
  const maxHeight = Math.max(MIN_HEIGHT, bounds.h - dockClearance - topClearance - 8);

  const modalWidth = Math.min(size.w, maxWidth);
  const modalHeight = Math.min(size.h, maxHeight);

  const maxOffsetX = Math.max(0, (bounds.w - modalWidth) / 2 - EDGE_PAD);
  const minOffsetY = -Math.max(0, bounds.h - dockClearance - topClearance - (collapsed ? 42 : modalHeight));
  const maxOffsetY = navMode === 'dock' ? 0 : Math.max(0, dockClearance - EDGE_PAD);

  const clampedX = Math.round(Math.min(maxOffsetX, Math.max(-maxOffsetX, offset.x)));
  const clampedY = Math.round(Math.min(maxOffsetY, Math.max(minOffsetY, offset.y)));

  const onHeaderPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: clampedX,
      origY: clampedY,
    };
  };

  const onHeaderPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    setOffset({
      x: drag.origX + (e.clientX - drag.startX),
      y: drag.origY + (e.clientY - drag.startY),
    });
  };

  const onHeaderPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const onResizePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origW: modalWidth,
      origH: modalHeight,
    };
  };

  const onResizePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = resizeRef.current;
    if (!r || r.pointerId !== e.pointerId) return;
    setSize({
      w: Math.min(maxWidth, Math.max(MIN_WIDTH, r.origW + (e.clientX - r.startX))),
      h: Math.min(maxHeight, Math.max(MIN_HEIGHT, r.origH + (e.clientY - r.startY))),
    });
  };

  const onResizePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (resizeRef.current?.pointerId === e.pointerId) {
      resizeRef.current = null;
    }
  };

  return (
    <div
      role="dialog"
      aria-label={`${title} inspector popup`}
      style={{
        bottom: `${dockClearance}px`,
        width: `${modalWidth}px`,
        height: collapsed ? '42px' : `${modalHeight}px`,
        transform: `translate(calc(-50% + ${clampedX}px), ${clampedY}px)`,
      }}
      className="wd-popup-shadow wd-popup-enter absolute left-1/2 z-30 flex flex-col overflow-hidden rounded-[14px] border border-[var(--line)] bg-[var(--bg)]"
    >
      {/* Draggable Popup Header (double-click resets position) */}
      <div
        onPointerDown={onHeaderPointerDown}
        onPointerMove={onHeaderPointerMove}
        onPointerUp={onHeaderPointerUp}
        onPointerCancel={onHeaderPointerUp}
        onDoubleClick={() => setOffset({ x: 0, y: 0 })}
        className="flex h-[42px] shrink-0 cursor-move select-none items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--bar)] px-3"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] bg-[var(--sel)] text-[var(--accent)]">
            <Icon name={icon} size="sm" />
          </span>
          <span className="truncate text-[13px] font-semibold text-[var(--text)]">
            {title}
          </span>
          {subtitle && (
            <span className="wd-mono hidden truncate text-[11px] text-[var(--muted)] sm:inline">
              · {subtitle}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onTogglePickMode}
            title="Pick Element (Alt+I)"
            aria-label="Toggle pick element mode"
            aria-pressed={isPickMode}
            className={`wd-focus inline-flex h-[26px] items-center gap-1 rounded-[6px] px-2 text-[11.5px] font-medium transition-colors ${
              isPickMode
                ? 'bg-[var(--primary)] text-white'
                : 'text-[var(--muted)] hover:bg-[var(--wd-bg-hover)] hover:text-[var(--text)]'
            }`}
          >
            <Icon name="cursor-select" size="xs" />
            <span className="hidden sm:inline">Pick</span>
          </button>
          <button
            type="button"
            onClick={onDockSplit}
            title="Switch to Split View"
            aria-label="Switch to Split View"
            className="wd-focus inline-flex h-[26px] items-center gap-1 rounded-[6px] border border-[var(--line)] bg-[var(--raised)] px-2 text-[11.5px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--fill)]"
          >
            <Icon name="layout-split" size="xs" />
            <span className="hidden sm:inline">Split</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand popup' : 'Collapse popup'}
            aria-label={collapsed ? 'Expand popup' : 'Collapse popup'}
            className="wd-focus inline-flex h-[26px] w-[26px] items-center justify-center rounded-[6px] text-[var(--muted)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--text)]"
          >
            <Icon name={collapsed ? 'window-maximize' : 'window-minimize'} size="xs" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close popup (Esc)"
            aria-label="Close inspector popup"
            className="wd-focus inline-flex h-[26px] w-[26px] items-center justify-center rounded-[6px] text-[var(--muted)] transition-colors hover:bg-[var(--danger)] hover:text-white"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {children}

          {/* Corner Resize Handle */}
          <div
            onPointerDown={onResizePointerDown}
            onPointerMove={onResizePointerMove}
            onPointerUp={onResizePointerUp}
            onPointerCancel={onResizePointerUp}
            title="Drag to resize popup"
            aria-label="Resize inspector popup"
            className="absolute right-0 bottom-0 h-4 w-4 cursor-nwse-resize touch-none"
          >
            <span
              aria-hidden="true"
              className="absolute right-1.5 bottom-1.5 block h-2 w-2 border-r-2 border-b-2 border-[var(--muted)]/60"
            />
          </div>
        </div>
      )}
    </div>
  );
}
