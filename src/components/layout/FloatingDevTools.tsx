import { type PointerEvent as ReactPointerEvent, type ReactNode, useRef, useState } from 'react';
import { Icon } from '../ui';

export interface FloatingDevToolsProps {
  title: string;
  isPickMode: boolean;
  onTogglePickMode: () => void;
  onDockSplit: () => void;
  onCloseFloating: () => void;
  children: ReactNode;
}

/**
 * Draggable, resizable, collapsible floating DevTools window for Floating Mode.
 */
export function FloatingDevTools({
  title,
  isPickMode,
  onTogglePickMode,
  onDockSplit,
  onCloseFloating,
  children,
}: FloatingDevToolsProps) {
  const [pos, setPos] = useState({ x: 48, y: 120 });
  const [size, setSize] = useState({ w: 560, h: 460 });
  const [collapsed, setCollapsed] = useState(false);

  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeRef = useRef<{ startX: number; startY: number; origW: number; origH: number } | null>(null);

  const onHeaderPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y };
  };

  const onHeaderPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const maxX = Math.max(24, window.innerWidth - 180);
    const maxY = Math.max(90, window.innerHeight - 56);
    setPos({
      x: Math.min(maxX, Math.max(12, dragRef.current.origX + dx)),
      y: Math.min(maxY, Math.max(84, dragRef.current.origY + dy)),
    });
  };

  const onHeaderPointerUp = () => {
    dragRef.current = null;
  };

  const onResizePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = { startX: e.clientX, startY: e.clientY, origW: size.w, origH: size.h };
  };

  const onResizePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    const dx = e.clientX - resizeRef.current.startX;
    const dy = e.clientY - resizeRef.current.startY;
    setSize({
      w: Math.min(window.innerWidth - 32, Math.max(340, resizeRef.current.origW + dx)),
      h: Math.min(window.innerHeight - 110, Math.max(240, resizeRef.current.origH + dy)),
    });
  };

  const onResizePointerUp = () => {
    resizeRef.current = null;
  };

  const clampedWidth = Math.min(size.w, typeof window !== 'undefined' ? window.innerWidth - 24 : size.w);
  const clampedHeight = Math.min(size.h, typeof window !== 'undefined' ? window.innerHeight - 120 : size.h);

  return (
    <div
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${clampedWidth}px`,
        height: collapsed ? 'auto' : `${clampedHeight}px`,
      }}
      className="fixed z-40 flex flex-col overflow-hidden rounded-[var(--wd-radius-lg)] border border-[var(--wd-border-strong)] bg-[var(--wd-bg-surface)] shadow-xl"
    >
      {/* Draggable Floating Titlebar */}
      <div
        onPointerDown={onHeaderPointerDown}
        onPointerMove={onHeaderPointerMove}
        onPointerUp={onHeaderPointerUp}
        onPointerCancel={onHeaderPointerUp}
        className="flex h-[36px] shrink-0 cursor-move select-none items-center justify-between gap-2 border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-chrome)] px-2.5"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Icon name="window-float" size="xs" className="text-[var(--wd-text-secondary)]" />
          <span className="truncate text-[12px] font-semibold text-[var(--wd-text-primary)]">
            {title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onTogglePickMode}
            title="Pick Element (Alt+I)"
            aria-label="Toggle pick element mode"
            className={`wd-focus inline-flex h-6 w-6 items-center justify-center rounded-[var(--wd-radius-sm)] transition-colors ${
              isPickMode
                ? 'bg-[var(--wd-status-info)]/20 text-[var(--wd-status-info)]'
                : 'text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]'
            }`}
          >
            <Icon name="cursor-select" size="xs" />
          </button>
          <button
            type="button"
            onClick={onDockSplit}
            title="Dock to Split Screen"
            aria-label="Dock to Split Screen"
            className="wd-focus inline-flex h-6 w-6 items-center justify-center rounded-[var(--wd-radius-sm)] text-[var(--wd-text-secondary)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]"
          >
            <Icon name="layout-split" size="xs" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand floating panel' : 'Collapse floating panel'}
            aria-label={collapsed ? 'Expand floating panel' : 'Collapse floating panel'}
            className="wd-focus inline-flex h-6 w-6 items-center justify-center rounded-[var(--wd-radius-sm)] text-[var(--wd-text-secondary)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]"
          >
            <Icon name={collapsed ? 'window-maximize' : 'window-minimize'} size="xs" />
          </button>
          <button
            type="button"
            onClick={onCloseFloating}
            title="Return to Standard view"
            aria-label="Return to Standard view"
            className="wd-focus inline-flex h-6 w-6 items-center justify-center rounded-[var(--wd-radius-sm)] text-[var(--wd-text-secondary)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]"
          >
            <Icon name="close" size="xs" />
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
            title="Drag to resize"
            aria-label="Resize floating inspector"
            className="absolute right-0 bottom-0 h-4 w-4 cursor-nwse-resize"
          >
            <span
              aria-hidden="true"
              className="absolute right-1 bottom-1 block h-2 w-2 border-r-2 border-b-2 border-[var(--wd-border-strong)]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
