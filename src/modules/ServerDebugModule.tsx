import { type FormEvent, useState } from 'react';
import { formatBytes, formatMs } from '../core/format';
import type { ApiProbeResponse, ModuleContextProps, SimulatorModule } from '../core/types';
import { Button, CodeViewer, Icon, KeyValueList, PanelHeader } from '../components/ui';

type ProbeMethod = 'GET' | 'HEAD' | 'OPTIONS';

function ServerDebugView({ report }: ModuleContextProps) {
  const [probeUrl, setProbeUrl] = useState(report?.finalUrl || 'https://api.github.com');
  const [method, setMethod] = useState<ProbeMethod>('GET');
  const [probing, setProbing] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [probeResult, setProbeResult] = useState<ApiProbeResponse | null>(null);

  const runProbe = async (e: FormEvent) => {
    e.preventDefault();
    const target = probeUrl.trim();
    if (!target) {
      setProbeError('Enter a public server or API URL to probe.');
      return;
    }

    setProbing(true);
    setProbeError(null);
    try {
      const res = await fetch('/api/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target, method }),
      });
      const data = (await res.json()) as ApiProbeResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Probe failed (HTTP ${res.status}).`);
      }
      setProbeResult(data);
    } catch (err) {
      setProbeError(err instanceof Error ? err.message : 'Unable to probe endpoint.');
    } finally {
      setProbing(false);
    }
  };

  const sd = report?.serverDebug;

  const serverRows = sd
    ? [
        { key: 'Origin Server', value: sd.originServer, note: 'Server header' },
        { key: 'X-Powered-By', value: sd.poweredBy, note: 'Runtime' },
        {
          key: 'Detected Runtimes',
          value: sd.detectedRuntimes.length ? sd.detectedRuntimes.join(', ') : 'No advertised runtime headers',
          note: String(sd.detectedRuntimes.length),
        },
        { key: 'CDN / Edge Proxy', value: sd.edgeProvider, note: 'Network' },
        { key: 'Cache-Control', value: sd.cacheControl, note: 'Caching' },
        { key: 'ETag', value: sd.etag, note: 'Revalidation' },
        { key: 'CORS Allow-Origin', value: sd.corsAllowOrigin, note: 'CORS' },
        { key: 'CORS Allow-Methods', value: sd.corsAllowMethods, note: 'CORS' },
      ]
    : [];

  const cookieRows = (sd?.cookieFlags ?? []).map((c) => ({
    key: c.name,
    value: `HttpOnly: ${c.httpOnly ? 'yes' : 'no'} · Secure: ${c.secure ? 'yes' : 'no'} · SameSite: ${c.sameSite}`,
    note: 'Redacted',
  }));

  return (
    <div className="space-y-6">
      <PanelHeader
        title="Server, Runtime & API Probe"
        subtitle="Inspect non-HTML servers, REST/JSON endpoints, origin runtimes, CORS, caching, and cookie security flags."
      />

      {/* Live API / Server Probe works even before loading an HTML report */}
      <section className="space-y-3 border-b border-[var(--wd-border-subtle)] pb-6">
        <h3 className="text-[13px] font-semibold text-[var(--wd-text-primary)]">
          Endpoint Probe
        </h3>
        <form onSubmit={runProbe} className="flex flex-col gap-2 sm:flex-row">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as ProbeMethod)}
            aria-label="HTTP method"
            className="wd-focus wd-mono h-9 rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-3 text-xs font-semibold text-[var(--wd-text-primary)]"
          >
            <option value="GET">GET</option>
            <option value="HEAD">HEAD</option>
            <option value="OPTIONS">OPTIONS</option>
          </select>
          <input
            type="text"
            inputMode="url"
            value={probeUrl}
            onChange={(e) => setProbeUrl(e.target.value)}
            placeholder="https://api.github.com"
            aria-label="Server or API endpoint URL"
            className="wd-focus wd-mono h-9 min-w-0 flex-1 rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-3 text-xs text-[var(--wd-text-primary)]"
          />
          <Button type="submit" variant="primary" disabled={probing}>
            <Icon name="search" size="sm" />
            <span>{probing ? 'Probing...' : 'Send Probe'}</span>
          </Button>
        </form>

        {probeError && (
          <p className="wd-selectable text-xs text-[var(--wd-status-error)]">{probeError}</p>
        )}

        {probeResult && (
          <div className="space-y-3 pt-2">
            <div className="wd-selectable flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--wd-text-secondary)]">
              <span className="wd-mono font-semibold text-[var(--wd-text-primary)]">
                {probeResult.method} {probeResult.statusCode} {probeResult.statusText}
              </span>
              <span className="wd-tabular">TTFB {formatMs(probeResult.ttfbMs)}</span>
              <span className="wd-tabular">Size {formatBytes(probeResult.bodyBytes)}</span>
              <span className="wd-mono">{probeResult.contentType}</span>
            </div>
            <KeyValueList rows={probeResult.headers.slice(0, 12)} showCopyAll />
            {probeResult.bodyPreview && (
              <CodeViewer
                code={probeResult.bodyPreview}
                filename={`${probeResult.method} response${probeResult.truncated ? ' (truncated)' : ''}`}
                maxHeightClass="max-h-72"
              />
            )}
          </div>
        )}
      </section>

      {sd && (
        <>
          <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
            <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
              Origin Server & Runtime Details
            </h3>
            <KeyValueList rows={serverRows} monoValues={false} showCopyAll />
          </section>

          <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
            <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
              Set-Cookie Security Flags ({cookieRows.length})
            </h3>
            <KeyValueList
              rows={cookieRows}
              showCopyAll
              emptyMessage="No Set-Cookie headers were sent by the origin."
            />
          </section>

          {sd.isJsonEndpoint && sd.jsonPreview && (
            <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
              <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">JSON Response Body</h3>
              <CodeViewer code={sd.jsonPreview} filename="response.json" maxHeightClass="max-h-80" />
            </section>
          )}
        </>
      )}
    </div>
  );
}

export const serverDebugModule: SimulatorModule = {
  id: 'server-debug',
  label: 'Server & API',
  group: 'Inspector',
  description: 'Origin runtimes, CORS, cookies, and live GET/HEAD/OPTIONS server probe.',
  requiresReport: false,
  getCount: (report) => (report ? String(report.serverDebug.detectedRuntimes.length) : ''),
  render: (props) => <ServerDebugView {...props} />,
};
