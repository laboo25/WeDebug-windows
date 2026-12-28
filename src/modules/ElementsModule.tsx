import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, CodeViewer, FilterTabs, Icon, KeyValueList, PanelHeader, SearchField } from '../components/ui';
import { buildSelectorPath, formatOpeningTag } from '../core/domSelector';
import type { ModuleContextProps, SimulatorModule } from '../core/types';

function ElementsView({
  report,
  selectedElementIndex,
  onSelectElement,
  isPickMode,
  onTogglePickMode,
}: ModuleContextProps) {
  const [tab, setTab] = useState('tree');
  const [query, setQuery] = useState('');
  const [maxDepth, setMaxDepth] = useState<number>(8);
  const [localSelectedIndex, setLocalSelectedIndex] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const rowRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  const selectedIndex =
    selectedElementIndex !== undefined ? selectedElementIndex : localSelectedIndex;

  const setSelectedIndex = (idx: number | null) => {
    if (onSelectElement) {
      onSelectElement(idx);
    } else {
      setLocalSelectedIndex(idx);
    }
  };

  useEffect(() => {
    if (selectedIndex === null) return;
    if (tab !== 'tree') setTab('tree');
    const el = rowRefs.current.get(selectedIndex);
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedIndex, tab]);

  const indexedTree = useMemo(() => {
    if (!report) return [];
    const q = query.trim().toLowerCase();
    return report.elementsTree
      .map((node, originalIndex) => ({ node, originalIndex }))
      .filter(({ node }) => {
        if (node.depth > maxDepth) return false;
        if (!q) return true;
        return (
          node.tag.includes(q) ||
          node.id.toLowerCase().includes(q) ||
          node.className.toLowerCase().includes(q) ||
          node.textPreview.toLowerCase().includes(q) ||
          node.attributes.toLowerCase().includes(q)
        );
      });
  }, [report, query, maxDepth]);

  const filteredMeta = useMemo(() => {
    if (!report) return [];
    const q = query.trim().toLowerCase();
    if (!q) return report.metaTags;
    return report.metaTags.filter(
      (m) => m.key.toLowerCase().includes(q) || m.value.toLowerCase().includes(q) || m.note.toLowerCase().includes(q),
    );
  }, [report, query]);

  const headingRows = useMemo(() => {
    if (!report) return [];
    const q = query.trim().toLowerCase();
    return report.headings
      .map((h) => ({ key: h.level, value: h.text, note: 'Heading' }))
      .filter((r) => !q || r.key.toLowerCase().includes(q) || r.value.toLowerCase().includes(q));
  }, [report, query]);

  const tagRows = useMemo(() => {
    if (!report) return [];
    const q = query.trim().toLowerCase();
    return report.tagBreakdown
      .map((t) => ({ key: `<${t.tag}>`, value: `${t.count} element(s)`, note: 'Count' }))
      .filter((r) => !q || r.key.toLowerCase().includes(q));
  }, [report, query]);

  if (!report) return null;

  const activeNode =
    selectedIndex !== null && report.elementsTree[selectedIndex]
      ? { node: report.elementsTree[selectedIndex], index: selectedIndex }
      : null;

  const selectorPath = activeNode ? buildSelectorPath(report.elementsTree, activeNode.index) : '';
  const tagSnippet = activeNode ? formatOpeningTag(activeNode.node) : '';

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="space-y-5">
      <PanelHeader
        title="Elements"
        subtitle={`${report.domElementCount.toLocaleString()} total DOM nodes · click any node to inspect attributes & selector`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {onTogglePickMode && (
              <Button
                size="sm"
                variant={isPickMode ? 'primary' : 'secondary'}
                onClick={onTogglePickMode}
                title="Click-to-select element in Split/Float preview (Alt+I)"
              >
                <Icon name="cursor-select" size="xs" />
                <span>{isPickMode ? 'Picking…' : 'Pick Element'}</span>
              </Button>
            )}
            {tab !== 'source' && (
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder={tab === 'tree' ? 'Filter tag, #id, .class...' : 'Filter entries...'}
              />
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={tab}
          onChange={(next) => {
            setTab(next);
            setQuery('');
          }}
          options={[
            { id: 'tree', label: 'DOM Tree', count: report.elementsTree.length },
            { id: 'meta', label: 'Meta Tags', count: report.metaTags.length },
            { id: 'headings', label: 'Headings', count: report.headings.length },
            { id: 'tags', label: 'Tag Counts', count: report.tagBreakdown.length },
            { id: 'source', label: 'HTML Snippet' },
          ]}
        />

        {tab === 'tree' && (
          <div className="flex items-center gap-1 text-[11px] text-[var(--wd-text-muted)]">
            <span className="mr-1">Depth:</span>
            {[2, 4, 8].map((d) => (
              <Button
                key={d}
                size="sm"
                variant={maxDepth === d ? 'primary' : 'ghost'}
                onClick={() => setMaxDepth(d)}
              >
                {d === 8 ? 'All' : `≤${d}`}
              </Button>
            ))}
          </div>
        )}
      </div>

      {tab === 'tree' && (
        indexedTree.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-[var(--wd-text-muted)]">
            {report.elementsTree.length === 0
              ? 'No HTML element tree available (non-HTML response).'
              : 'No DOM nodes match that filter.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
            <div className="wd-mono max-h-[520px] divide-y divide-[var(--wd-border-subtle)] overflow-auto rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] text-[12px]">
              {indexedTree.map(({ node, originalIndex }) => {
                const isSelected = selectedIndex === originalIndex;
                return (
                  <button
                    key={`${node.tag}-${originalIndex}`}
                    ref={(el) => {
                      if (el) {
                        rowRefs.current.set(originalIndex, el);
                      } else {
                        rowRefs.current.delete(originalIndex);
                      }
                    }}
                    type="button"
                    onClick={() => setSelectedIndex(originalIndex)}
                    style={{ paddingLeft: `${12 + Math.min(node.depth, 7) * 16}px` }}
                    className={`wd-focus flex w-full flex-wrap items-baseline gap-x-2 gap-y-0.5 py-1.5 pr-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-[var(--wd-status-info)]/10 ring-1 ring-inset ring-[var(--wd-status-info)]'
                        : 'hover:bg-[var(--wd-bg-surface-alt)]'
                    }`}
                  >
                    <span className="font-semibold text-[var(--wd-text-primary)]">&lt;{node.tag}</span>
                    {node.id && <span className="text-[var(--wd-status-info)]">#{node.id}</span>}
                    {node.className && <span className="text-[var(--wd-text-muted)]">.{node.className}</span>}
                    {node.attributes && (
                      <span className="break-all text-[var(--wd-text-secondary)]">{node.attributes}</span>
                    )}
                    <span className="font-semibold text-[var(--wd-text-primary)]">&gt;</span>
                    {node.textPreview && (
                      <span className="truncate font-sans text-[11.5px] text-[var(--wd-text-muted)]">
                        {node.textPreview}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <aside className="space-y-3 rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[12.5px] font-semibold text-[var(--wd-text-primary)]">
                  Node Inspector
                </h3>
                {activeNode && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedIndex(null)}
                    aria-label="Close node inspector"
                  >
                    <Icon name="close" size="xs" />
                  </Button>
                )}
              </div>

              {!activeNode ? (
                <p className="text-[12px] leading-relaxed text-[var(--wd-text-muted)]">
                  Select any element in the DOM tree to inspect its CSS selector path, attributes, and copy its tag markup.
                </p>
              ) : (
                <div className="space-y-3 text-[12px]">
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-[var(--wd-text-muted)]">Selector Path</span>
                    <p className="wd-mono break-all rounded-[var(--wd-radius-sm)] bg-[var(--wd-bg-surface-alt)] px-2.5 py-1.5 text-[11.5px] text-[var(--wd-text-primary)]">
                      {selectorPath}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                    <div className="rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] px-2.5 py-1.5">
                      <span className="block text-[10.5px] text-[var(--wd-text-muted)]">Tag</span>
                      <span className="wd-mono font-semibold text-[var(--wd-text-primary)]">&lt;{activeNode.node.tag}&gt;</span>
                    </div>
                    <div className="rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] px-2.5 py-1.5">
                      <span className="block text-[10.5px] text-[var(--wd-text-muted)]">Depth</span>
                      <span className="wd-mono font-semibold text-[var(--wd-text-primary)]">{activeNode.node.depth}</span>
                    </div>
                  </div>

                  {activeNode.node.id && (
                    <div className="space-y-0.5">
                      <span className="text-[11px] text-[var(--wd-text-muted)]">ID</span>
                      <p className="wd-mono text-[11.5px] text-[var(--wd-status-info)]">#{activeNode.node.id}</p>
                    </div>
                  )}

                  {activeNode.node.className && (
                    <div className="space-y-0.5">
                      <span className="text-[11px] text-[var(--wd-text-muted)]">Classes</span>
                      <p className="wd-mono break-all text-[11.5px] text-[var(--wd-text-primary)]">
                        {activeNode.node.className.split('.').filter(Boolean).join(' ')}
                      </p>
                    </div>
                  )}

                  {activeNode.node.attributes && (
                    <div className="space-y-0.5">
                      <span className="text-[11px] text-[var(--wd-text-muted)]">Attributes</span>
                      <p className="wd-mono break-all text-[11.5px] text-[var(--wd-text-secondary)]">
                        {activeNode.node.attributes}
                      </p>
                    </div>
                  )}

                  {activeNode.node.textPreview && (
                    <div className="space-y-0.5">
                      <span className="text-[11px] text-[var(--wd-text-muted)]">Text Preview</span>
                      <p className="break-words text-[11.5px] text-[var(--wd-text-secondary)]">
                        {activeNode.node.textPreview}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 border-t border-[var(--wd-border-subtle)] pt-3">
                    <Button size="sm" variant="secondary" onClick={() => void copyText(selectorPath, 'selector')}>
                      <Icon name={copiedKey === 'selector' ? 'check' : 'copy'} size="xs" />
                      <span>{copiedKey === 'selector' ? 'Copied' : 'Copy selector'}</span>
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => void copyText(tagSnippet, 'tag')}>
                      <Icon name={copiedKey === 'tag' ? 'check' : 'copy'} size="xs" />
                      <span>{copiedKey === 'tag' ? 'Copied' : 'Copy HTML'}</span>
                    </Button>
                  </div>
                </div>
              )}
            </aside>
          </div>
        )
      )}

      {tab === 'meta' && <KeyValueList rows={filteredMeta} emptyMessage="No matching meta tags discovered." />}
      {tab === 'headings' && <KeyValueList rows={headingRows} emptyMessage="No matching H1-H6 headings discovered." monoValues={false} />}
      {tab === 'tags' && <KeyValueList rows={tagRows} emptyMessage="No matching HTML tags counted." />}
      {tab === 'source' && <CodeViewer code={report.htmlSnippet || '(empty response)'} filename="HTML Response Preview" />}
    </div>
  );
}

export const elementsModule: SimulatorModule = {
  id: 'elements',
  label: 'Elements',
  group: 'Inspector',
  description: 'Interactive DOM tree, node inspector, selector copy, meta tags, headings, and source snippet.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.elementsTree.length || report.domElementCount) : ''),
  render: (props) => <ElementsView {...props} />,
};
