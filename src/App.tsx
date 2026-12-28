import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { Button, EmptyState, Icon, MetricStrip, SkeletonRows } from './components/ui';
import { downloadJson, formatBytes, formatMs } from './core/format';
import { SAMPLE_SNAPSHOT } from './core/sampleReport';
import type { InspectionReport } from './core/types';
import { APP_INFO } from './core/version';
import { moduleRegistry } from './registry/moduleRegistry';

const QUICK_TARGETS = ['https://example.com', 'https://rust-lang.org', 'https://slint.dev'];

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('wd-theme');
    return saved ? saved === 'dark' : true;
  });
  const [accent, setAccent] = useState<string>(() => localStorage.getItem('wd-accent') || 'slate');
  const [urlInput, setUrlInput] = useState<string>('https://example.com');
  const [activeModuleId, setActiveModuleId] = useState<string>('overview');
  const [report, setReport] = useState<InspectionReport | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    localStorage.setItem('wd-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    const root = document.documentElement;
    if (accent === 'slate') {
      root.removeAttribute('data-accent');
    } else {
      root.setAttribute('data-accent', accent);
    }
    localStorage.setItem('wd-accent', accent);
  }, [accent]);

  const inspectUrl = useCallback(async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setError('Enter a public http:// or https:// URL to inspect.');
      return;
    }

    setUrlInput(trimmed);
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });

      const payload = (await response.json()) as InspectionReport & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || `Inspection failed (HTTP ${response.status}).`);
      }

      setReport(payload);
      setActiveModuleId((prev) => {
        const mod = moduleRegistry.getById(prev);
        return mod && mod.group === 'Project' ? 'overview' : prev;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect that website right now.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSubmitUrl = (e: FormEvent) => {
    e.preventDefault();
    void inspectUrl(urlInput);
  };

  const handleLoadSnapshot = useCallback(() => {
    setError(null);
    setReport({ ...SAMPLE_SNAPSHOT, inspectedAt: new Date().toISOString() });
    setUrlInput(SAMPLE_SNAPSHOT.requestedUrl);
    setActiveModuleId('overview');
  }, []);

  const handleExportJson = useCallback(() => {
    if (!report) return;
    downloadJson(report, `wedebug-report-v${APP_INFO.version}.json`);
  }, [report]);

  const activeModule = useMemo(
    () => moduleRegistry.getById(activeModuleId) ?? moduleRegistry.getAll()[0],
    [activeModuleId],
  );

  const metrics = useMemo(() => {
    if (!report) return [];
    return [
      { label: 'Status', value: String(report.statusCode), hint: report.statusText },
      { label: 'TTFB', value: formatMs(report.ttfbMs), hint: `Total ${formatMs(report.totalMs)}` },
      { label: 'Transfer', value: formatBytes(report.transferBytes), hint: report.contentEncoding },
      { label: 'DOM Nodes', value: report.domElementCount.toLocaleString(), hint: `${report.assets.length} assets` },
      { label: 'Issues', value: String(report.issueCount), hint: `${report.diagnostics.length} checks` },
    ];
  }, [report]);

  const moduleProps = {
    report,
    isLoading,
    error,
    onInspectUrl: (target: string) => void inspectUrl(target),
    onLoadSnapshot: handleLoadSnapshot,
    accent,
    onAccentChange: setAccent,
    isDark,
    onToggleTheme: () => setIsDark((prev) => !prev),
  };

  const showEmptyReportState = activeModule.requiresReport && !report && !isLoading;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--wd-bg-canvas)] text-[var(--wd-text-primary)]">
      <TopBar
        urlInput={urlInput}
        onUrlInputChange={setUrlInput}
        onSubmitUrl={handleSubmitUrl}
        isLoading={isLoading}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        hasReport={Boolean(report)}
        onExportJson={handleExportJson}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar
          activeModuleId={activeModule.id}
          onSelectModule={setActiveModuleId}
          report={report}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="min-w-0 flex-1 overflow-y-auto bg-[var(--wd-bg-surface)] px-5 py-7 sm:px-8 lg:px-12 lg:py-9">
          <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-7">
            {error && (
              <div
                role="alert"
                className="flex flex-col gap-3 rounded-[var(--wd-radius-md)] border border-[var(--wd-status-error)]/40 bg-[var(--wd-bg-surface-alt)] px-4 py-3 text-[12.5px] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <Icon name="error" size="md" className="mt-0.5 text-[var(--wd-status-error)]" />
                  <div>
                    <span className="font-semibold text-[var(--wd-status-error)]">Error · </span>
                    <span className="text-[var(--wd-text-primary)]">{error}</span>
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={handleLoadSnapshot}>
                  Open snapshot
                </Button>
              </div>
            )}

            {report && activeModule.group === 'Inspector' && !isLoading && (
              <MetricStrip items={metrics} />
            )}

            {isLoading && activeModule.requiresReport ? (
              <SkeletonRows rows={7} />
            ) : showEmptyReportState ? (
              <EmptyState
                title="Debug any website or API."
                description="Interactive simulator for the native WeDebug Windows app (Rust + Slint in wedebug-native/). Inspect headers, React/Redux state, media audits, server runtimes, and endpoints."
                actions={
                  <>
                    <Button variant="primary" onClick={handleLoadSnapshot}>
                      Open sample snapshot
                    </Button>
                    <div className="flex flex-wrap items-center justify-center gap-1 pl-1">
                      {QUICK_TARGETS.map((target) => (
                        <Button
                          key={target}
                          variant="ghost"
                          size="sm"
                          onClick={() => void inspectUrl(target)}
                        >
                          {target.replace(/^https:\/\//, '')}
                        </Button>
                      ))}
                    </div>
                  </>
                }
              />
            ) : (
              <section>{activeModule.render(moduleProps)}</section>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
