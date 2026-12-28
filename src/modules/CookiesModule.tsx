import { useMemo, useState } from 'react';
import { Button, FilterTabs, Icon, KeyValueList, PanelHeader, SearchField, SeverityLabel } from '../components/ui';
import { downloadJson } from '../core/format';
import type { CookieDetailEntry, ModuleContextProps, SimulatorModule } from '../core/types';
import { APP_INFO } from '../core/version';

function buildRecommendedHeader(cookie: CookieDetailEntry): string {
  const sameSite = cookie.sameSite && cookie.sameSite !== 'Unspecified' ? cookie.sameSite : 'Lax';
  const path = cookie.path || '/';
  return `Set-Cookie: ${cookie.name}=<value>; Path=${path}; HttpOnly; Secure; SameSite=${sameSite}`;
}

function CookiesView({ report }: ModuleContextProps) {
  const [filter, setFilter] = useState<'all' | 'issues' | 'httponly' | 'js' | 'secure'>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CookieDetailEntry | null>(null);
  const [copied, setCopied] = useState(false);

  const counts = useMemo(() => {
    const list = report?.cookies ?? [];
    return {
      all: list.length,
      issues: list.filter((c) => c.issues.length > 0).length,
      httponly: list.filter((c) => c.httpOnly).length,
      js: list.filter((c) => !c.httpOnly).length,
      secure: list.filter((c) => c.secure).length,
    };
  }, [report]);

  const filtered = useMemo(() => {
    const list = report?.cookies ?? [];
    const q = query.trim().toLowerCase();
    return list.filter((c) => {
      if (filter === 'issues' && c.issues.length === 0) return false;
      if (filter === 'httponly' && !c.httpOnly) return false;
      if (filter === 'js' && c.httpOnly) return false;
      if (filter === 'secure' && !c.secure) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.domain.toLowerCase().includes(q) ||
        c.issues.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [report, filter, query]);

  if (!report) return null;

  const handleExportRedacted = () => {
    downloadJson(
      {
        exportedAt: new Date().toISOString(),
        appVersion: APP_INFO.fullVersion,
        url: report.finalUrl,
        note: 'Cookie values are redacted for privacy.',
        cookies: report.cookies,
      },
      `wedebug-cookies-redacted-v${APP_INFO.version}.json`,
    );
  };

  const handleCopyFix = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="space-y-5">
      <PanelHeader
        title="Cookies"
        subtitle={`${counts.all} cookie(s) · ${counts.httponly} HttpOnly · ${counts.secure} Secure · ${counts.issues} warning(s) · values strictly redacted`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchField value={query} onChange={setQuery} placeholder="Filter name or domain..." />
            <Button size="sm" variant="secondary" onClick={handleExportRedacted} disabled={counts.all === 0}>
              <Icon name="download" size="xs" />
              <span>Export</span>
            </Button>
          </div>
        }
      />

      <FilterTabs
        value={filter}
        onChange={(v) => setFilter(v as typeof filter)}
        options={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'issues', label: 'Warnings', count: counts.issues },
          { id: 'httponly', label: 'HttpOnly', count: counts.httponly },
          { id: 'js', label: 'JS-readable', count: counts.js },
          { id: 'secure', label: 'Secure', count: counts.secure },
        ]}
      />

      {report.cookies.length === 0 ? (
        <KeyValueList
          rows={[
            {
              key: 'Set-Cookie',
              value: 'No Set-Cookie headers were returned on the initial response. Use Attach CDP in wedebug-native/ for runtime browser cookies.',
              note: 'Static HTTP',
            },
          ]}
          monoValues={false}
        />
      ) : filtered.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-[var(--wd-text-muted)]">
          No cookies match the active filter.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_340px]">
          <div className="overflow-x-auto rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)]">
            <table className="w-full min-w-[600px] text-left text-[12px]">
              <thead className="border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] text-[11px] text-[var(--wd-text-muted)]">
                <tr>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Value</th>
                  <th className="px-3 py-2 font-medium">Domain / Path</th>
                  <th className="px-3 py-2 font-medium">Flags</th>
                  <th className="px-3 py-2 font-medium">Security</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wd-border-subtle)]">
                {filtered.map((cookie, idx) => {
                  const isSelected = selected?.name === cookie.name && selected?.domain === cookie.domain;
                  return (
                    <tr
                      key={`${cookie.name}-${idx}`}
                      onClick={() => setSelected(cookie)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[var(--wd-bg-surface-alt)] ring-1 ring-inset ring-[var(--wd-border-strong)]'
                          : 'hover:bg-[var(--wd-bg-surface-alt)]'
                      }`}
                    >
                      <td className="wd-mono whitespace-nowrap px-3 py-2 font-semibold text-[var(--wd-text-primary)]">
                        {cookie.name}
                      </td>
                      <td className="wd-mono whitespace-nowrap px-3 py-2 text-[var(--wd-text-muted)]">
                        {cookie.valuePreview}
                      </td>
                      <td className="wd-mono whitespace-nowrap px-3 py-2 text-[var(--wd-text-secondary)]">
                        {cookie.domain}{cookie.path}
                      </td>
                      <td className="wd-mono whitespace-nowrap px-3 py-2 text-[11.5px] text-[var(--wd-text-secondary)]">
                        {[
                          cookie.httpOnly ? 'HttpOnly' : 'JS-readable',
                          cookie.secure ? 'Secure' : 'No Secure',
                          `SameSite=${cookie.sameSite}`,
                          cookie.maxAge || cookie.expires,
                        ].join(' · ')}
                      </td>
                      <td className="px-3 py-2">
                        {cookie.issues.length === 0 ? (
                          <SeverityLabel severity="pass" />
                        ) : (
                          <SeverityLabel severity="warn" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <aside className="space-y-3 rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[12.5px] font-semibold text-[var(--wd-text-primary)]">
                Cookie Security Audit
              </h3>
              {selected && (
                <Button size="sm" variant="ghost" onClick={() => setSelected(null)} aria-label="Close cookie audit">
                  <Icon name="close" size="xs" />
                </Button>
              )}
            </div>

            {!selected ? (
              <p className="text-[12px] leading-relaxed text-[var(--wd-text-muted)]">
                Select any cookie row to view expiry, flag breakdown, and a hardened `Set-Cookie` header recommendation.
              </p>
            ) : (
              <div className="space-y-3 text-[12px]">
                <KeyValueList
                  rows={[
                    { key: 'Name', value: selected.name, note: 'Cookie' },
                    { key: 'Value', value: selected.valuePreview, note: 'Redacted' },
                    { key: 'Scope', value: `${selected.domain}${selected.path}`, note: 'Domain/Path' },
                    { key: 'Lifetime', value: selected.maxAge || selected.expires || 'Session', note: 'Expiry' },
                    { key: 'HttpOnly', value: selected.httpOnly ? 'Enabled' : 'Disabled (JS accessible)', note: 'Flag' },
                    { key: 'Secure', value: selected.secure ? 'Enabled (HTTPS only)' : 'Disabled', note: 'Flag' },
                    { key: 'SameSite', value: selected.sameSite, note: 'CSRF' },
                  ]}
                />

                {selected.issues.length > 0 && (
                  <div className="space-y-1.5 border-t border-[var(--wd-border-subtle)] pt-3">
                    <span className="text-[11px] font-medium text-[var(--wd-status-warn)]">Warnings</span>
                    <ul className="list-disc space-y-0.5 pl-4 text-[11.5px] text-[var(--wd-text-secondary)]">
                      {selected.issues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-1.5 border-t border-[var(--wd-border-subtle)] pt-3">
                  <span className="text-[11px] font-medium text-[var(--wd-text-muted)]">Recommended Header</span>
                  <p className="wd-mono break-all rounded-[var(--wd-radius-sm)] bg-[var(--wd-bg-surface-alt)] px-2.5 py-1.5 text-[11px] text-[var(--wd-text-primary)]">
                    {buildRecommendedHeader(selected)}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleCopyFix(buildRecommendedHeader(selected))}
                  >
                    <Icon name={copied ? 'check' : 'copy'} size="xs" />
                    <span>{copied ? 'Copied' : 'Copy recommendation'}</span>
                  </Button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export const cookiesModule: SimulatorModule = {
  id: 'cookies',
  label: 'Cookies',
  group: 'Inspector',
  description: 'Searchable Set-Cookie security auditor with redacted export and remediation hints.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.cookies.length) : ''),
  render: (props) => <CookiesView {...props} />,
};
