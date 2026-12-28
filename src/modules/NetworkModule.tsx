import { useMemo, useState } from 'react';
import { Button, CodeViewer, FilterTabs, Icon, KeyValueList, PanelHeader, SearchField } from '../components/ui';
import { downloadJson, formatBytes, formatMs } from '../core/format';
import type { ApiProbeResponse, ModuleContextProps, NetworkRequestEntry, SimulatorModule } from '../core/types';
import { APP_INFO } from '../core/version';

type ProbeMethod = 'GET' | 'HEAD' | 'OPTIONS';

function NetworkView({ report }: ModuleContextProps) {
  const [tab, setTab] = useState('requests');
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'internal' | 'external'>('all');
  const [selectedReq, setSelectedReq] = useState<NetworkRequestEntry | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [probeMethod, setProbeMethod] = useState<ProbeMethod>('GET');
  const [probing, setProbing] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [probeResult, setProbeResult] = useState<ApiProbeResponse | null>(null);

  const filteredRequests = useMemo(() => {
    if (!report) return [];
    const q = query.trim().toLowerCase();
    return report.networkRequests.filter((r) => {
      if (kindFilter !== 'all' && r.kind.toLowerCase() !== kindFilter) return false;
      if (scopeFilter !== 'all' && r.scope !== scopeFilter) return false;
      if (!q) return true;
      return r.url.toLowerCase().includes(q) || r.type.toLowerCase().includes(q) || r.note.toLowerCase().includes(q);
    });
  }, [report, query, kindFilter, scopeFilter]);

  const filteredHeaders = useMemo(() => {
    if (!report) return [];
    const q = query.trim().toLowerCase();
    if (!q) return report.headers;
    return report.headers.filter((h) => h.key.toLowerCase().includes(q) || h.value.toLowerCase().includes(q));
  }, [report, query]);

  if (!report) return null;

  const redirectRows = report.redirectChain.map((hop, idx) => ({
    key: `Hop ${idx + 1} (${hop.status})`,
    value: hop.url,
    note: 'Redirect',
  }));

  const countByKind = (kind: NetworkRequestEntry['kind']) =>
    report.networkRequests.filter((r) => r.kind === kind).length;

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleSelectRequest = (req: NetworkRequestEntry) => {
    setSelectedReq(req);
    setProbeError(null);
    setProbeResult(null);
  };

  const handleProbeRequest = async () => {
    if (!selectedReq) return;
    setProbing(true);
    setProbeError(null);
    setProbeResult(null);
    try {
      const res = await fetch('/api/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: selectedReq.url, method: probeMethod }),
      });
      const data = (await res.json()) as ApiProbeResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Probe failed (HTTP ${res.status}).`);
      }
      setProbeResult(data);
    } catch (err) {
      setProbeError(err instanceof Error ? err.message : 'Unable to probe selected URL.');
    } finally {
      setProbing(false);
    }
  };

  const handleExportNetwork = () => {
    downloadJson(
      {
        exportedAt: new Date().toISOString(),
        appVersion: APP_INFO.fullVersion,
        finalUrl: report.finalUrl,
        timing: { ttfbMs: report.ttfbMs, totalMs: report.totalMs, transferBytes: report.transferBytes },
        redirects: report.redirectChain,
        headers: report.headers,
        requests: report.networkRequests,
      },
      `wedebug-network-v${APP_INFO.version}.json`,
    );
  };

  return (
    <div className="space-y-5">
      <PanelHeader
        title="Network"
        subtitle={`${report.networkRequests.length} entries · TTFB ${formatMs(report.ttfbMs)} · Total ${formatMs(report.totalMs)} · ${formatBytes(report.transferBytes)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {tab !== 'redirects' && (
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder={tab === 'requests' ? 'Filter URL or type...' : 'Filter header name...'}
              />
            )}
            <Button size="sm" variant="secondary" onClick={handleExportNetwork}>
              <Icon name="download" size="xs" />
              <span>Export</span>
            </Button>
          </div>
        }
      />

      <FilterTabs
        value={tab}
        onChange={(next) => {
          setTab(next);
          setQuery('');
        }}
        options={[
          { id: 'requests', label: 'Requests', count: report.networkRequests.length },
          { id: 'headers', label: 'Response Headers', count: report.headers.length },
          { id: 'redirects', label: 'Redirects', count: report.redirectChain.length },
        ]}
      />

      {tab === 'requests' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FilterTabs
              value={kindFilter}
              onChange={setKindFilter}
              options={[
                { id: 'all', label: 'All', count: report.networkRequests.length },
                { id: 'document', label: 'Doc', count: countByKind('Document') },
                { id: 'redirect', label: 'Redirect', count: countByKind('Redirect') },
                { id: 'script', label: 'JS', count: countByKind('Script') },
                { id: 'stylesheet', label: 'CSS', count: countByKind('Stylesheet') },
                { id: 'image', label: 'Img', count: countByKind('Image') },
                { id: 'font', label: 'Font', count: countByKind('Font') },
                { id: 'preload', label: 'Preload', count: countByKind('Preload') },
              ]}
            />
            <div className="flex items-center gap-1">
              {(['all', 'internal', 'external'] as const).map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={scopeFilter === s ? 'primary' : 'ghost'}
                  onClick={() => setScopeFilter(s)}
                >
                  {s === 'all' ? 'All scopes' : s === 'internal' ? 'Internal' : 'External'}
                </Button>
              ))}
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[var(--wd-text-muted)]">
              No matching network entries.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_360px]">
              <div className="overflow-x-auto rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)]">
                <table className="w-full min-w-[600px] text-left text-[12px]">
                  <thead className="border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] text-[11px] text-[var(--wd-text-muted)]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Kind</th>
                      <th className="px-3 py-2 font-medium">URL</th>
                      <th className="px-3 py-2 font-medium">Type</th>
                      <th className="px-3 py-2 text-right font-medium">Size</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--wd-border-subtle)]">
                    {filteredRequests.map((req, idx) => {
                      const isSelected = selectedReq?.url === req.url && selectedReq?.kind === req.kind;
                      return (
                        <tr
                          key={`${req.url}-${idx}`}
                          onClick={() => handleSelectRequest(req)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[var(--wd-bg-surface-alt)] ring-1 ring-inset ring-[var(--wd-border-strong)]'
                              : 'hover:bg-[var(--wd-bg-surface-alt)]'
                          }`}
                        >
                          <td className="wd-mono whitespace-nowrap px-3 py-2 font-medium text-[var(--wd-text-primary)]">
                            {req.status}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-[var(--wd-text-secondary)]">
                            {req.kind}
                          </td>
                          <td className="wd-mono max-w-[320px] truncate px-3 py-2 text-[var(--wd-text-primary)]" title={req.url}>
                            {req.url}
                          </td>
                          <td className="wd-mono whitespace-nowrap px-3 py-2 text-[var(--wd-text-muted)]">
                            {req.type}
                          </td>
                          <td className="wd-mono whitespace-nowrap px-3 py-2 text-right text-[var(--wd-text-secondary)]">
                            {req.sizeBytes !== null ? formatBytes(req.sizeBytes) : req.note}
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
                    Request Inspector
                  </h3>
                  {selectedReq && (
                    <Button size="sm" variant="ghost" onClick={() => setSelectedReq(null)} aria-label="Close request inspector">
                      <Icon name="close" size="xs" />
                    </Button>
                  )}
                </div>

                {!selectedReq ? (
                  <p className="text-[12px] leading-relaxed text-[var(--wd-text-muted)]">
                    Click any request row to inspect details, copy its URL or cURL command, or run a live GET/HEAD/OPTIONS probe.
                  </p>
                ) : (
                  <div className="space-y-3 text-[12px]">
                    <div className="space-y-1">
                      <span className="text-[11px] text-[var(--wd-text-muted)]">{selectedReq.method} · {selectedReq.status} · {selectedReq.scope}</span>
                      <p className="wd-mono break-all rounded-[var(--wd-radius-sm)] bg-[var(--wd-bg-surface-alt)] px-2.5 py-1.5 text-[11.5px] text-[var(--wd-text-primary)]">
                        {selectedReq.url}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => void copyText(selectedReq.url, 'url')}>
                        <Icon name={copiedKey === 'url' ? 'check' : 'copy'} size="xs" />
                        <span>{copiedKey === 'url' ? 'Copied' : 'Copy URL'}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void copyText(`curl -i -X ${probeMethod} "${selectedReq.url}"`, 'curl')}
                      >
                        <Icon name={copiedKey === 'curl' ? 'check' : 'copy'} size="xs" />
                        <span>{copiedKey === 'curl' ? 'Copied' : 'Copy cURL'}</span>
                      </Button>
                    </div>

                    <div className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-3">
                      <span className="text-[11px] font-medium text-[var(--wd-text-muted)]">Live Request Probe</span>
                      <div className="flex items-center gap-2">
                        <select
                          value={probeMethod}
                          onChange={(e) => setProbeMethod(e.target.value as ProbeMethod)}
                          aria-label="Probe HTTP method"
                          className="wd-focus wd-mono h-8 rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-2 text-[11.5px] text-[var(--wd-text-primary)]"
                        >
                          <option value="GET">GET</option>
                          <option value="HEAD">HEAD</option>
                          <option value="OPTIONS">OPTIONS</option>
                        </select>
                        <Button size="sm" variant="primary" onClick={() => void handleProbeRequest()} disabled={probing}>
                          {probing ? 'Probing...' : 'Send Probe'}
                        </Button>
                      </div>

                      {probeError && (
                        <p className="text-[11.5px] text-[var(--wd-status-error)]">{probeError}</p>
                      )}

                      {probeResult && (
                        <div className="space-y-2 pt-1">
                          <div className="wd-mono flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[var(--wd-text-secondary)]">
                            <span className="font-semibold text-[var(--wd-text-primary)]">
                              {probeResult.statusCode} {probeResult.statusText}
                            </span>
                            <span>TTFB {formatMs(probeResult.ttfbMs)}</span>
                            <span>{formatBytes(probeResult.bodyBytes)}</span>
                          </div>
                          <KeyValueList rows={probeResult.headers.slice(0, 8)} />
                          {probeResult.bodyPreview && (
                            <CodeViewer
                              code={probeResult.bodyPreview}
                              filename={`${probeResult.method} Response Preview`}
                              maxHeightClass="max-h-[160px]"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </aside>
            </div>
          )}
        </div>
      )}

      {tab === 'headers' && <KeyValueList rows={filteredHeaders} emptyMessage="No matching response headers." />}
      {tab === 'redirects' && <KeyValueList rows={redirectRows} emptyMessage="No redirects followed for this URL." />}
    </div>
  );
}

export const networkModule: SimulatorModule = {
  id: 'network',
  label: 'Network',
  group: 'Inspector',
  description: 'Requests, scope/kind filters, live probe drawer, cURL copy, export, headers, and redirects.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.networkRequests.length) : ''),
  render: (props) => <NetworkView {...props} />,
};
