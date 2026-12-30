import { useMemo, useState } from 'react';
import { safeExternalUrl } from '../core/format';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { CopyButton, FilterTabs, Icon, PanelHeader, SearchField } from '../components/ui';

type AssetFilter = 'all' | 'Script' | 'Stylesheet' | 'Image' | 'Link';

function AssetsView({ report }: ModuleContextProps) {
  const [kind, setKind] = useState<AssetFilter>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: report?.assets.length ?? 0 };
    for (const a of report?.assets ?? []) {
      map[a.kind] = (map[a.kind] || 0) + 1;
    }
    return map;
  }, [report]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (report?.assets ?? []).filter((a) => {
      if (kind !== 'all' && a.kind !== kind) return false;
      if (!q) return true;
      return a.url.toLowerCase().includes(q) || a.detail.toLowerCase().includes(q);
    });
  }, [report, kind, query]);

  if (!report) return null;

  return (
    <div className="space-y-5">
      <PanelHeader
        title="Assets & Links"
        subtitle={`${report.assets.length} discovered scripts, stylesheets, images, and hyperlinks`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="Filter URL or detail..."
              ariaLabel="Filter assets and links"
            />
            <CopyButton
              text={filtered.map((a) => a.url).join('\n')}
              label="Copy URLs"
              variant="secondary"
              size="sm"
              disabled={filtered.length === 0}
            />
          </div>
        }
      />

      <FilterTabs
        ariaLabel="Asset type filter"
        value={kind}
        onChange={setKind}
        options={[
          { id: 'all', label: 'All', count: counts.all || 0 },
          { id: 'Script', label: 'Scripts', count: counts.Script || 0 },
          { id: 'Stylesheet', label: 'CSS', count: counts.Stylesheet || 0 },
          { id: 'Image', label: 'Images', count: counts.Image || 0 },
          { id: 'Link', label: 'Links', count: counts.Link || 0 },
        ]}
      />

      {!filtered.length ? (
        <p className="py-8 text-center text-sm text-[var(--wd-text-muted)]">
          No assets match the current filter.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--wd-border-subtle)] text-[var(--wd-text-muted)]">
                <th className="py-2 pr-4 font-medium">Type</th>
                <th className="py-2 pr-4 font-medium">Resource URL</th>
                <th className="py-2 pr-4 font-medium">Detail</th>
                <th className="py-2 pr-3 text-right font-medium">Scope</th>
                <th className="w-8 py-2 text-right font-medium" aria-label="Copy" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--wd-border-subtle)]">
              {filtered.map((asset, idx) => {
                const href = safeExternalUrl(asset.url);
                return (
                  <tr
                    key={`${asset.kind}-${asset.url}-${idx}`}
                    className="group transition-colors duration-100 hover:bg-[var(--wd-bg-surface-alt)]/70"
                  >
                    <td className="wd-selectable whitespace-nowrap py-2.5 pr-4 font-medium text-[var(--wd-text-primary)]">
                      {asset.kind}
                    </td>
                    <td className="wd-mono wd-selectable max-w-[420px] truncate py-2.5 pr-4 text-[var(--wd-text-secondary)]">
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="wd-focus inline-flex items-center gap-1 hover:text-[var(--wd-accent)] hover:underline"
                          title={asset.url}
                        >
                          <span className="truncate">{asset.url}</span>
                          <Icon name="external-link" size="xs" />
                        </a>
                      ) : (
                        asset.url
                      )}
                    </td>
                    <td
                      className={`wd-selectable whitespace-nowrap py-2.5 pr-4 ${
                        asset.detail === 'missing alt' || asset.detail === 'blocking'
                          ? 'font-medium text-[var(--wd-status-warn)]'
                          : 'text-[var(--wd-text-secondary)]'
                      }`}
                    >
                      {asset.detail}
                    </td>
                    <td className="wd-selectable whitespace-nowrap py-2.5 pr-3 text-right text-[var(--wd-text-muted)]">
                      {asset.scope}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                        <CopyButton
                          text={asset.url}
                          ariaLabel={`Copy ${asset.kind} URL`}
                          title="Copy URL"
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export const assetsModule: SimulatorModule = {
  id: 'assets',
  label: 'Assets & Links',
  group: 'Inspector',
  description: 'Scripts, stylesheets, images, and hyperlinks discovered in HTML.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.assets.length) : ''),
  render: (props) => <AssetsView {...props} />,
};
