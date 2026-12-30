import { useMemo, useState } from 'react';
import { buildSelectorPath, formatShortTag } from '../../core/domSelector';
import type { ElementNodeEntry, InspectionReport } from '../../core/types';
import { Icon } from '../ui';

type PreviewViewport = 'desktop' | 'tablet' | 'mobile';
type PreviewSource = 'web' | 'live' | 'dom';

interface TreeNode {
  node: ElementNodeEntry;
  index: number;
  children: TreeNode[];
}

function buildNestedTree(nodes: ElementNodeEntry[]): TreeNode[] {
  const roots: TreeNode[] = [];
  const stack: TreeNode[] = [];

  nodes.forEach((node, index) => {
    const entry: TreeNode = { node, index, children: [] };
    while (stack.length > 0 && stack[stack.length - 1].node.depth >= node.depth) {
      stack.pop();
    }
    if (stack.length === 0) {
      roots.push(entry);
    } else {
      stack[stack.length - 1].children.push(entry);
    }
    stack.push(entry);
  });

  return roots;
}

function getViewportWidthClass(viewport: PreviewViewport): string {
  if (viewport === 'mobile') return 'max-w-[375px]';
  if (viewport === 'tablet') return 'max-w-[768px]';
  return 'max-w-full';
}

function getRoleHint(tag: string): string {
  const t = tag.toLowerCase();
  if (['header', 'nav', 'main', 'footer', 'aside', 'section', 'article'].includes(t)) return 'landmark';
  if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(t)) return 'heading';
  if (t === 'a') return 'link';
  if (t === 'button') return 'button';
  if (t === 'img' || t === 'svg' || t === 'picture') return 'media';
  if (t === 'form' || t === 'input' || t === 'select' || t === 'textarea') return 'form';
  return 'container';
}

function extractAttrValue(attributes: string, attrName: string): string {
  const regex = new RegExp(`${attrName}="([^"]*)"`, 'i');
  return attributes.match(regex)?.[1] ?? '';
}

export interface InspectPreviewPaneProps {
  report: InspectionReport;
  selectedElementIndex: number | null;
  isPickMode: boolean;
  onTogglePickMode: () => void;
  onSelectElement: (index: number) => void;
  dockVisible?: boolean;
}

/**
 * Zero-engine interactive DOM canvas & sandboxed HTML preview.
 * Supports hover bounding highlight and click-to-select synced with the Elements inspector.
 */
export function InspectPreviewPane({
  report,
  selectedElementIndex,
  isPickMode,
  onTogglePickMode,
  onSelectElement,
  dockVisible = false,
}: InspectPreviewPaneProps) {
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [source, setSource] = useState<PreviewSource>(() => (report.previewHtml || report.htmlSnippet ? 'web' : 'dom'));
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const nestedTree = useMemo(() => buildNestedTree(report.elementsTree), [report.elementsTree]);

  const activeHover =
    hoveredIndex !== null && report.elementsTree[hoveredIndex]
      ? { node: report.elementsTree[hoveredIndex], index: hoveredIndex }
      : null;

  const activeHoverSelector = useMemo(
    () => (activeHover ? buildSelectorPath(report.elementsTree, activeHover.index) : ''),
    [activeHover, report.elementsTree],
  );

  const activeSelected =
    selectedElementIndex !== null && report.elementsTree[selectedElementIndex]
      ? { node: report.elementsTree[selectedElementIndex], index: selectedElementIndex }
      : null;

  const renderVisualNode = (item: TreeNode) => {
    const { node, index, children } = item;
    const role = getRoleHint(node.tag);
    const isSelected = selectedElementIndex === index;
    const isHovered = hoveredIndex === index;
    const isSkipTag = node.tag === 'script' || node.tag === 'style' || node.tag === 'meta' || node.tag === 'link';

    if (isSkipTag && !isSelected) {
      return null;
    }

    const imgSrc = role === 'media' && node.tag === 'img' ? extractAttrValue(node.attributes, 'src') : '';
    const imgAlt = role === 'media' && node.tag === 'img' ? extractAttrValue(node.attributes, 'alt') : '';

    const outlineClass = isSelected
      ? 'ring-2 ring-[var(--wd-status-info)] border-[var(--wd-status-info)] bg-[var(--wd-status-info)]/10'
      : isHovered
        ? isPickMode
          ? 'ring-1 ring-[var(--wd-status-info)] border-[var(--wd-status-info)]/70 bg-[var(--wd-status-info)]/5'
          : 'border-[var(--wd-border-strong)] bg-[var(--wd-bg-surface-alt)]'
        : role === 'landmark'
          ? 'border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)]'
          : role === 'button'
            ? 'border-[var(--wd-border-strong)] bg-[var(--wd-bg-surface-alt)]'
            : 'border-[var(--wd-border-subtle)]/70 bg-transparent';

    const handleSelect = (e: React.MouseEvent) => {
      e.stopPropagation();
      onSelectElement(index);
    };

    const handleEnter = (e: React.MouseEvent) => {
      e.stopPropagation();
      setHoveredIndex(index);
    };

    const handleLeave = (e: React.MouseEvent) => {
      e.stopPropagation();
      setHoveredIndex((prev) => (prev === index ? null : prev));
    };

    const textClass =
      node.tag === 'h1'
        ? 'text-[18px] font-semibold tracking-[-0.02em] text-[var(--wd-text-primary)]'
        : node.tag === 'h2'
          ? 'text-[15px] font-semibold text-[var(--wd-text-primary)]'
          : role === 'heading'
            ? 'text-[13.5px] font-semibold text-[var(--wd-text-primary)]'
            : role === 'link'
              ? 'text-[12.5px] text-[var(--wd-status-info)] underline underline-offset-2'
              : role === 'button'
                ? 'text-[12px] font-medium text-[var(--wd-text-primary)]'
                : 'text-[12.5px] text-[var(--wd-text-secondary)]';

    return (
      <div
        key={`${node.tag}-${index}`}
        role="button"
        tabIndex={0}
        onClick={handleSelect}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onSelectElement(index);
          }
        }}
        onMouseOver={handleEnter}
        onMouseOut={handleLeave}
        className={`relative rounded-[var(--wd-radius-sm)] border transition-colors duration-100 ${
          isPickMode ? 'cursor-crosshair' : 'cursor-pointer'
        } ${role === 'landmark' ? 'p-3' : role === 'button' ? 'inline-flex items-center px-3 py-1.5' : 'px-2.5 py-2'} ${outlineClass}`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="wd-mono text-[10px] text-[var(--wd-text-muted)]">
            {formatShortTag(node)}
          </span>
          {node.attributes && role !== 'media' && (
            <span className="wd-mono max-w-[260px] truncate text-[10px] text-[var(--wd-text-muted)]">
              {node.attributes}
            </span>
          )}
        </div>

        {role === 'media' && (
          <div className="mt-1.5 flex items-center gap-2 rounded-[var(--wd-radius-sm)] border border-dashed border-[var(--wd-border-strong)] bg-[var(--wd-bg-canvas)] px-2.5 py-2 text-[11px] text-[var(--wd-text-muted)]">
            <Icon name="globe" size="xs" />
            <span className="wd-mono truncate">
              {imgAlt || imgSrc || `<${node.tag}> media slot`}
            </span>
          </div>
        )}

        {node.textPreview && (
          <p className={`mt-1 break-words leading-snug ${textClass}`}>
            {node.textPreview}
          </p>
        )}

        {children.length > 0 && (
          <div className={`mt-2 ${node.tag === 'nav' || node.tag === 'header' ? 'flex flex-wrap gap-2' : 'space-y-2'}`}>
            {children.map(renderVisualNode)}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--wd-bg-canvas)]">
      {/* Compact Preview Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePickMode}
            title="Click-to-select element mode (Alt+I)"
            aria-pressed={isPickMode}
            className={`wd-focus inline-flex h-[28px] items-center gap-1.5 rounded-[var(--wd-radius-sm)] border px-2.5 text-[11.5px] font-medium transition-colors ${
              isPickMode
                ? 'border-[var(--wd-status-info)] bg-[var(--wd-status-info)]/15 text-[var(--wd-status-info)]'
                : 'border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] text-[var(--wd-text-primary)] hover:bg-[var(--wd-bg-hover)]'
            }`}
          >
            <Icon name="cursor-select" size="xs" />
            <span>{isPickMode ? 'Picking…' : 'Pick Element'}</span>
          </button>

          <div className="flex items-center rounded-[var(--wd-radius-sm)] bg-[var(--wd-bg-surface-alt)] p-0.5 text-[11px]">
            {([
              { id: 'web', label: 'Web Preview' },
              { id: 'live', label: 'Live Site' },
              { id: 'dom', label: 'DOM Map' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSource(opt.id)}
                className={`wd-focus rounded-[4px] px-2 py-1 font-medium transition-colors ${
                  source === opt.id
                    ? 'bg-[var(--wd-bg-surface)] text-[var(--wd-text-primary)]'
                    : 'text-[var(--wd-text-secondary)] hover:text-[var(--wd-text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <a
            href={report.finalUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open live website in a new browser tab"
            className="wd-focus inline-flex h-[28px] items-center gap-1 rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] px-2 text-[11px] font-medium text-[var(--wd-text-secondary)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]"
          >
            <Icon name="globe" size="xs" />
            <span className="hidden sm:inline">Open</span>
          </a>
        </div>

        <div className="flex items-center gap-1">
          {([
            { id: 'desktop', label: 'Desktop viewport', icon: 'desktop' },
            { id: 'tablet', label: 'Tablet 768px', icon: 'tablet' },
            { id: 'mobile', label: 'Mobile 375px', icon: 'smartphone' },
          ] as const).map((vp) => (
            <button
              key={vp.id}
              type="button"
              aria-label={vp.label}
              title={vp.label}
              onClick={() => setViewport(vp.id)}
              className={`wd-focus inline-flex h-[28px] w-[28px] items-center justify-center rounded-[var(--wd-radius-sm)] transition-colors ${
                viewport === vp.id
                  ? 'bg-[var(--wd-accent)] text-[var(--wd-accent-text)]'
                  : 'text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]'
              }`}
            >
              <Icon name={vp.icon} size="xs" />
            </button>
          ))}
        </div>
      </div>

      {/* Live Preview Canvas (full-bleed like a browser on desktop, framed on tablet/mobile) */}
      <div
        className={`flex min-h-0 flex-1 flex-col overflow-auto ${
          viewport === 'desktop' ? 'bg-[var(--bg)]' : `bg-[var(--bar)] p-3 sm:p-4 ${dockVisible ? 'pb-[68px]' : ''}`
        } ${isPickMode ? 'cursor-crosshair' : ''}`}
        onMouseLeave={() => setHoveredIndex(null)}
      >
        <div
          className={`mx-auto flex w-full flex-1 flex-col transition-[max-width] duration-200 ${getViewportWidthClass(viewport)}`}
        >
          <div
            className={`flex flex-1 flex-col overflow-hidden bg-[var(--bg)] ${
              viewport === 'desktop'
                ? 'min-h-0'
                : 'min-h-[420px] rounded-[10px] border border-[var(--line)]'
            }`}
          >
            {/* Show device frame header only in Tablet / Mobile responsive preview */}
            {viewport !== 'desktop' && (
              <div className="flex h-[30px] shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--bar)] px-3 text-[11px] text-[var(--muted)]">
                <span className="wd-mono truncate">{report.finalUrl}</span>
                <span className="wd-mono shrink-0">
                  {viewport === 'mobile' ? '375px' : '768px'}
                </span>
              </div>
            )}

            {source === 'dom' ? (
              nestedTree.length === 0 ? (
                <p className="p-8 text-center text-[12.5px] text-[var(--muted)]">
                  No parsed HTML elements available for interactive picking.
                </p>
              ) : (
                <div
                  className={`flex-1 space-y-2 overflow-auto p-3 sm:p-4 ${
                    dockVisible ? 'pb-[72px]' : ''
                  }`}
                >
                  {nestedTree.map(renderVisualNode)}
                </div>
              )
            ) : source === 'web' ? (
              <iframe
                title={`Web preview of ${report.finalUrl}`}
                sandbox=""
                srcDoc={
                  report.previewHtml ||
                  report.htmlSnippet ||
                  '<p style="font-family:Inter,-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;padding:16px">Empty HTML response.</p>'
                }
                className="min-h-[420px] w-full flex-1 bg-white"
              />
            ) : (
              <div className="flex min-h-0 flex-1 flex-col">
                {report.frameBlockedReason && (
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--wd-status-warn)]/10 px-3 py-2 text-[11.5px] text-[var(--text)]">
                    <span>
                      {report.frameBlockedReason}. Switch to <strong>Web Preview</strong> or open externally if blank.
                    </span>
                    <a
                      href={report.finalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline underline-offset-2"
                    >
                      Open site
                    </a>
                  </div>
                )}
                <iframe
                  title={`Live site preview of ${report.finalUrl}`}
                  src={report.finalUrl}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  referrerPolicy="no-referrer"
                  className="min-h-[420px] w-full flex-1 bg-white"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Live Selection & Hover Readout Bar (shown in Split/Sidebar modes without floated bar) */}
      {!dockVisible && (
        <div className="flex h-[32px] shrink-0 items-center justify-between gap-3 border-t border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-3 text-[11px]">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 font-medium text-[var(--wd-text-muted)]">
            {activeHover ? 'Hover' : activeSelected ? 'Selected' : isPickMode ? 'Pick Mode' : 'Preview'}
          </span>
          <span aria-hidden="true" className="text-[var(--wd-text-muted)]">·</span>
          <span className="wd-mono truncate text-[var(--wd-text-primary)]">
            {activeHover
              ? `${activeHoverSelector} (depth ${activeHover.node.depth})`
              : activeSelected
                ? `${buildSelectorPath(report.elementsTree, activeSelected.index)} (depth ${activeSelected.node.depth})`
                : isPickMode
                  ? 'Switch to DOM Map to click & inspect elements'
                  : `${report.elementsTree.length} selectable nodes · Alt+I to pick`}
          </span>
        </div>

        <span className="shrink-0 text-[var(--wd-text-muted)]">
          {source === 'web'
            ? 'Safe sandboxed HTML'
            : source === 'live'
              ? 'Live remote iframe'
              : 'Zero-JS DOM canvas'}
        </span>
        </div>
      )}
    </div>
  );
}
