import { type FormEvent, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserChrome } from './components/layout/BrowserChrome';
import { DevToolsTabs } from './components/layout/DevToolsTabs';
import { FloatingDevTools } from './components/layout/FloatingDevTools';
import { InspectPreviewPane } from './components/layout/InspectPreviewPane';
import { AppLogo, Button, Icon, MetricStrip, SkeletonRows } from './components/ui';
import { downloadJson, formatBytes, formatMs } from './core/format';
import { SAMPLE_SNAPSHOT } from './core/sampleReport';
import type { BrowserTabState, InspectLayoutMode, InspectionReport } from './core/types';
import { APP_INFO } from './core/version';
import { moduleRegistry } from './registry/moduleRegistry';

const STARTER_TARGETS = ['https://example.com', 'https://rust-lang.org', 'https://slint.dev'];
const MAX_RECENT_URLS = 6;

function extractHostLabel(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'New Tab';
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    return new URL(withProto).hostname.replace(/^www\./, '') || trimmed;
  } catch {
    return trimmed;
  }
}

function createEmptyTab(id: number): BrowserTabState {
  return {
    id,
    title: 'New Tab',
    urlInput: '',
    history: [],
    historyIndex: -1,
    activeModuleId: 'overview',
    report: null,
    isLoading: false,
    error: null,
    layoutMode: 'standard',
    isPickMode: false,
    selectedElementIndex: null,
  };
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('wd-theme');
    return saved ? saved === 'dark' : true;
  });
  const [accent, setAccent] = useState<string>(() => localStorage.getItem('wd-accent') || 'slate');
  const [recentUrls, setRecentUrls] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('wd-history');
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed)) return parsed.slice(0, MAX_RECENT_URLS);
      }
    } catch {
      // Ignore malformed localStorage
    }
    return [];
  });

  const nextTabIdRef = useRef(2);
  const addressInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [tabs, setTabs] = useState<BrowserTabState[]>(() => [createEmptyTab(1)]);
  const [activeTabId, setActiveTabId] = useState<number>(1);
  const [startUrlInput, setStartUrlInput] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState<boolean>(false);
  const [splitPercent, setSplitPercent] = useState<number>(48);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const isResizingSplitRef = useRef<boolean>(false);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId],
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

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

  useEffect(() => {
    localStorage.setItem('wd-history', JSON.stringify(recentUrls));
  }, [recentUrls]);

  // Keyboard shortcuts: Ctrl+K focuses address bar, Alt+I toggles click-to-select element picker
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        addressInputRef.current?.focus();
        addressInputRef.current?.select();
      } else if (e.altKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setTabs((prev) =>
          prev.map((t) => {
            if (t.id !== activeTabId || !t.report) return t;
            const nextPick = !t.isPickMode;
            return {
              ...t,
              isPickMode: nextPick,
              layoutMode: nextPick && t.layoutMode === 'standard' ? 'split' : t.layoutMode,
            };
          }),
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTabId]);

  useEffect(() => {
    const syncFullscreen = () => setIsMaximized(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const handleToggleMaximize = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => setIsMaximized(false));
    } else if (document.documentElement.requestFullscreen) {
      void document.documentElement.requestFullscreen().catch(() => {
        setIsMaximized((prev) => !prev);
      });
    } else {
      setIsMaximized((prev) => !prev);
    }
  }, []);

  const handleMinimizeWindow = useCallback(() => {
    showToast('Minimize runs natively in the Windows app (wedebug-native/).');
  }, [showToast]);

  const handleCloseWindow = useCallback(() => {
    showToast('Close exits the native Windows app (wedebug-native/).');
  }, [showToast]);

  const recordRecentUrl = useCallback((url: string) => {
    setRecentUrls((prev) => [
      url,
      ...prev.filter((item) => item.toLowerCase() !== url.toLowerCase()),
    ].slice(0, MAX_RECENT_URLS));
  }, []);

  const updateTab = useCallback((tabId: number, updater: (prev: BrowserTabState) => BrowserTabState) => {
    setTabs((prev) => prev.map((tab) => (tab.id === tabId ? updater(tab) : tab)));
  }, []);

  const inspectUrlInTab = useCallback(
    async (tabId: number, rawUrl: string, pushHistory = true) => {
      const trimmed = rawUrl.trim();
      if (!trimmed) {
        updateTab(tabId, (t) => ({ ...t, error: 'Enter a public http:// or https:// URL to inspect.' }));
        return;
      }

      const normalizedUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

      updateTab(tabId, (t) => {
        const nextHistory = pushHistory
          ? [...t.history.slice(0, t.historyIndex + 1), normalizedUrl]
          : t.history;
        const nextIndex = pushHistory ? nextHistory.length - 1 : t.historyIndex;
        return {
          ...t,
          urlInput: normalizedUrl,
          title: extractHostLabel(normalizedUrl),
          history: nextHistory,
          historyIndex: nextIndex,
          isLoading: true,
          error: null,
        };
      });

      try {
        const response = await fetch('/api/inspect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: normalizedUrl }),
        });

        const payload = (await response.json()) as InspectionReport & { error?: string };
        if (!response.ok) {
          throw new Error(payload.error || `Inspection failed (HTTP ${response.status}).`);
        }

        const finalUrl = payload.finalUrl || normalizedUrl;
        recordRecentUrl(finalUrl);

        updateTab(tabId, (t) => {
          const mod = moduleRegistry.getById(t.activeModuleId);
          return {
            ...t,
            isLoading: false,
            error: null,
            report: payload,
            urlInput: finalUrl,
            title: payload.pageTitle?.trim() || extractHostLabel(finalUrl),
            selectedElementIndex: null,
            activeModuleId: mod && mod.group === 'Project' ? 'overview' : t.activeModuleId,
          };
        });
      } catch (err) {
        updateTab(tabId, (t) => ({
          ...t,
          isLoading: false,
          error: err instanceof Error ? err.message : 'Unable to inspect that website right now.',
        }));
      }
    },
    [recordRecentUrl, updateTab],
  );

  const handleSubmitAddressBar = (e: FormEvent) => {
    e.preventDefault();
    void inspectUrlInTab(activeTab.id, activeTab.urlInput, true);
  };

  const handleSubmitStartUrl = (e: FormEvent) => {
    e.preventDefault();
    const target = startUrlInput.trim();
    if (!target) return;
    setStartUrlInput('');
    void inspectUrlInTab(activeTab.id, target, true);
  };

  const handleClearUrl = () => {
    updateTab(activeTab.id, (t) => ({ ...t, urlInput: '', error: null }));
    addressInputRef.current?.focus();
  };

  const handleBack = () => {
    if (activeTab.historyIndex <= 0) return;
    const prevIdx = activeTab.historyIndex - 1;
    const prevUrl = activeTab.history[prevIdx];
    updateTab(activeTab.id, (t) => ({ ...t, historyIndex: prevIdx, urlInput: prevUrl }));
    void inspectUrlInTab(activeTab.id, prevUrl, false);
  };

  const handleForward = () => {
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const nextUrl = activeTab.history[nextIdx];
    updateTab(activeTab.id, (t) => ({ ...t, historyIndex: nextIdx, urlInput: nextUrl }));
    void inspectUrlInTab(activeTab.id, nextUrl, false);
  };

  const handleReload = () => {
    if (!activeTab.urlInput.trim()) return;
    void inspectUrlInTab(activeTab.id, activeTab.urlInput, false);
  };

  const handleNewTab = () => {
    const id = nextTabIdRef.current++;
    setTabs((prev) => [...prev, createEmptyTab(id)]);
    setActiveTabId(id);
    window.setTimeout(() => addressInputRef.current?.focus(), 0);
  };

  const handleCloseTab = (tabId: number) => {
    setTabs((prev) => {
      if (prev.length <= 1) return prev;
      const idx = prev.findIndex((t) => t.id === tabId);
      const next = prev.filter((t) => t.id !== tabId);
      if (tabId === activeTabId) {
        const fallback = next[Math.max(0, idx - 1)] ?? next[0];
        setActiveTabId(fallback.id);
      }
      return next;
    });
  };

  const handleLoadSnapshot = useCallback(() => {
    const snap: InspectionReport = { ...SAMPLE_SNAPSHOT, inspectedAt: new Date().toISOString() };
    updateTab(activeTab.id, (t) => ({
      ...t,
      error: null,
      isLoading: false,
      report: snap,
      urlInput: snap.requestedUrl,
      title: snap.pageTitle || extractHostLabel(snap.requestedUrl),
      history: [...t.history.slice(0, t.historyIndex + 1), snap.requestedUrl],
      historyIndex: t.historyIndex + 1,
      selectedElementIndex: null,
      activeModuleId: 'overview',
    }));
  }, [activeTab.id, updateTab]);

  const handleExportJson = useCallback(() => {
    if (!activeTab.report) return;
    const filename = `wedebug-report-v${APP_INFO.version}.json`;
    downloadJson(activeTab.report, filename);
    showToast(`Exported ${filename}`);
  }, [activeTab.report, showToast]);

  const activeModule = useMemo(
    () => moduleRegistry.getById(activeTab.activeModuleId) ?? moduleRegistry.getAll()[0],
    [activeTab.activeModuleId],
  );

  const selectModule = useCallback(
    (moduleId: string) => {
      updateTab(activeTab.id, (t) => ({ ...t, activeModuleId: moduleId }));
    },
    [activeTab.id, updateTab],
  );

  const handleChangeLayoutMode = useCallback(
    (mode: InspectLayoutMode) => {
      updateTab(activeTab.id, (t) => ({
        ...t,
        layoutMode: mode,
        isPickMode: mode === 'standard' ? false : t.isPickMode,
      }));
    },
    [activeTab.id, updateTab],
  );

  const handleTogglePickMode = useCallback(() => {
    updateTab(activeTab.id, (t) => {
      if (!t.report) return t;
      const nextPick = !t.isPickMode;
      return {
        ...t,
        isPickMode: nextPick,
        layoutMode: nextPick && t.layoutMode === 'standard' ? 'split' : t.layoutMode,
      };
    });
    showToast('Click any block in the preview to inspect it in Elements (Alt+I to toggle).');
  }, [activeTab.id, showToast, updateTab]);

  const handleSelectElement = useCallback(
    (index: number | null) => {
      updateTab(activeTab.id, (t) => ({
        ...t,
        selectedElementIndex: index,
        activeModuleId: index !== null ? 'elements' : t.activeModuleId,
      }));
    },
    [activeTab.id, updateTab],
  );

  const handleSplitPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingSplitRef.current = true;
  };

  const handleSplitPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isResizingSplitRef.current || !splitContainerRef.current) return;
    const rect = splitContainerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = ((e.clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.min(72, Math.max(28, next)));
  };

  const handleSplitPointerUp = () => {
    isResizingSplitRef.current = false;
  };

  const metrics = useMemo(() => {
    const report = activeTab.report;
    if (!report) return [];
    const statusTone: 'ok' | 'warn' | 'error' =
      report.statusCode >= 500
        ? 'error'
        : report.statusCode >= 400
          ? 'warn'
          : 'ok';
    const issueTone: 'ok' | 'error' = report.issueCount > 0 ? 'error' : 'ok';

    return [
      {
        label: 'Status',
        value: String(report.statusCode),
        hint: report.statusText,
        tone: statusTone,
        onClick: () => selectModule('network'),
      },
      {
        label: 'TTFB',
        value: formatMs(report.ttfbMs),
        hint: `Total ${formatMs(report.totalMs)}`,
        onClick: () => selectModule('performance'),
      },
      {
        label: 'Transfer',
        value: formatBytes(report.transferBytes),
        hint: report.contentEncoding,
        onClick: () => selectModule('network'),
      },
      {
        label: 'DOM Nodes',
        value: report.domElementCount.toLocaleString(),
        hint: `${report.assets.length} assets`,
        onClick: () => selectModule('elements'),
      },
      {
        label: 'Issues',
        value: String(report.issueCount),
        hint: `${report.diagnostics.length} checks`,
        tone: issueTone,
        onClick: () => selectModule('diagnostics'),
      },
    ];
  }, [activeTab.report, selectModule]);

  const moduleProps = {
    report: activeTab.report,
    isLoading: activeTab.isLoading,
    error: activeTab.error,
    onInspectUrl: (target: string) => void inspectUrlInTab(activeTab.id, target, true),
    onLoadSnapshot: handleLoadSnapshot,
    accent,
    onAccentChange: setAccent,
    isDark,
    onToggleTheme: () => setIsDark((prev) => !prev),
    selectedElementIndex: activeTab.selectedElementIndex,
    onSelectElement: handleSelectElement,
    isPickMode: activeTab.isPickMode,
    onTogglePickMode: handleTogglePickMode,
  };

  const showStartView = activeModule.requiresReport && !activeTab.report && !activeTab.isLoading;
  const effectiveLayout: InspectLayoutMode = activeTab.report ? activeTab.layoutMode : 'standard';

  const inspectorBody = (
    <div className="flex w-full flex-col gap-5">
      {activeTab.error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-[var(--wd-radius-md)] border border-[var(--wd-status-error)]/40 bg-[var(--wd-bg-surface)] px-4 py-3 text-[12.5px] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <Icon name="error" size="md" className="mt-0.5 text-[var(--wd-status-error)]" />
            <div>
              <span className="font-semibold text-[var(--wd-status-error)]">Error · </span>
              <span className="text-[var(--wd-text-primary)]">{activeTab.error}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleReload}>
              Retry
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLoadSnapshot}>
              Open snapshot
            </Button>
          </div>
        </div>
      )}

      {activeTab.report && activeModule.group === 'Inspector' && !activeTab.isLoading && (
        <MetricStrip items={metrics} />
      )}

      {activeTab.isLoading && activeModule.requiresReport ? (
        <SkeletonRows rows={7} />
      ) : showStartView ? (
        <section className="mx-auto flex w-full max-w-[580px] flex-col items-center gap-6 py-12 text-center sm:py-16">
          <div className="flex flex-col items-center gap-2.5">
            <AppLogo size={44} />
            <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--wd-text-primary)]">
              WeDebug
            </h1>
            <p className="max-w-[420px] text-[13px] leading-relaxed text-[var(--wd-text-secondary)]">
              Inspect Elements, Console signals, Network requests, Cookies, Storage, React/Redux state, and server endpoints without a heavy browser engine.
            </p>
          </div>

          <form onSubmit={handleSubmitStartUrl} className="w-full">
            <div className="flex h-[44px] items-center gap-3 rounded-full border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-4 transition-colors focus-within:border-[var(--wd-border-strong)]">
              <Icon name="search" size="md" className="text-[var(--wd-text-muted)]" />
              <input
                type="text"
                inputMode="url"
                value={startUrlInput}
                onChange={(e) => setStartUrlInput(e.target.value)}
                placeholder="https://example.com"
                aria-label="Website URL to debug"
                className="wd-mono min-w-0 flex-1 bg-transparent text-[13px] text-[var(--wd-text-primary)] placeholder:text-[var(--wd-text-muted)] focus:outline-none"
              />
              <Button type="submit" variant="primary" size="sm">
                Inspect
              </Button>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[12px]">
            <Button variant="secondary" size="sm" onClick={() => selectModule('remote')}>
              <Icon name="globe" size="xs" />
              <span>Remote Mobile Debug</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLoadSnapshot}>
              Sample snapshot
            </Button>
            <span className="text-[var(--wd-text-muted)]" aria-hidden="true">·</span>
            {STARTER_TARGETS.map((target) => (
              <Button
                key={target}
                variant="ghost"
                size="sm"
                onClick={() => void inspectUrlInTab(activeTab.id, target, true)}
              >
                {extractHostLabel(target)}
              </Button>
            ))}
          </div>

          {recentUrls.length > 0 && (
            <div className="w-full border-t border-[var(--wd-border-subtle)] pt-5 text-left">
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="text-[11px] font-medium text-[var(--wd-text-muted)]">
                  Recent inspections
                </span>
                <button
                  type="button"
                  onClick={() => setRecentUrls([])}
                  className="wd-focus rounded px-1.5 py-0.5 text-[11px] text-[var(--wd-text-muted)] transition-colors hover:bg-[var(--wd-bg-surface-alt)] hover:text-[var(--wd-text-primary)]"
                >
                  Clear
                </button>
              </div>
              <div className="divide-y divide-[var(--wd-border-subtle)]">
                {recentUrls.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => void inspectUrlInTab(activeTab.id, url, true)}
                    className="wd-focus flex w-full items-center justify-between gap-3 rounded-[var(--wd-radius-sm)] px-2 py-2 text-left transition-colors hover:bg-[var(--wd-bg-surface-alt)]"
                  >
                    <span className="wd-mono min-w-0 truncate text-[12px] text-[var(--wd-text-primary)]">
                      {url}
                    </span>
                    <Icon name="arrow-right" size="xs" className="text-[var(--wd-text-muted)]" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <section>{activeModule.render(moduleProps)}</section>
      )}
    </div>
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--wd-bg-surface)] text-[var(--wd-text-primary)]">
      <BrowserChrome
        tabs={tabs}
        activeTab={activeTab}
        addressInputRef={addressInputRef}
        onSelectTab={setActiveTabId}
        onCloseTab={handleCloseTab}
        onNewTab={handleNewTab}
        onBack={handleBack}
        onForward={handleForward}
        onReload={handleReload}
        onUrlInputChange={(val) => updateTab(activeTab.id, (t) => ({ ...t, urlInput: val }))}
        onClearUrl={handleClearUrl}
        onSubmitUrl={handleSubmitAddressBar}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onExportJson={handleExportJson}
        layoutMode={activeTab.layoutMode}
        onChangeLayoutMode={handleChangeLayoutMode}
        isPickMode={activeTab.isPickMode}
        onTogglePickMode={handleTogglePickMode}
        isMaximized={isMaximized}
        onMinimizeWindow={handleMinimizeWindow}
        onToggleMaximize={handleToggleMaximize}
        onCloseWindow={handleCloseWindow}
      />

      {effectiveLayout === 'standard' && (
        <>
          <DevToolsTabs
            activeModuleId={activeModule.id}
            onSelectModule={selectModule}
            report={activeTab.report}
          />
          <main className="min-w-0 flex-1 overflow-y-auto bg-[var(--wd-bg-canvas)] px-5 py-7 sm:px-8 lg:px-12 lg:py-9">
            <div className="mx-auto w-full max-w-[1080px]">{inspectorBody}</div>
          </main>
        </>
      )}

      {effectiveLayout === 'split' && activeTab.report && (
        <div
          ref={splitContainerRef}
          className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row"
        >
          <section
            style={{ flexBasis: `${splitPercent}%` }}
            className="flex min-h-[260px] min-w-0 flex-1 flex-col border-b border-[var(--wd-border-subtle)] lg:flex-none lg:border-r lg:border-b-0"
          >
            <InspectPreviewPane
              report={activeTab.report}
              selectedElementIndex={activeTab.selectedElementIndex}
              isPickMode={activeTab.isPickMode}
              onTogglePickMode={handleTogglePickMode}
              onSelectElement={(idx) => handleSelectElement(idx)}
            />
          </section>

          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize split screen inspector"
            onPointerDown={handleSplitPointerDown}
            onPointerMove={handleSplitPointerMove}
            onPointerUp={handleSplitPointerUp}
            onPointerCancel={handleSplitPointerUp}
            className="hidden w-[5px] shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--wd-accent)]/25 lg:block"
          />

          <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--wd-bg-canvas)]">
            <DevToolsTabs
              activeModuleId={activeModule.id}
              onSelectModule={selectModule}
              report={activeTab.report}
            />
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
              {inspectorBody}
            </div>
          </section>
        </div>
      )}

      {effectiveLayout === 'floating' && activeTab.report && (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <InspectPreviewPane
            report={activeTab.report}
            selectedElementIndex={activeTab.selectedElementIndex}
            isPickMode={activeTab.isPickMode}
            onTogglePickMode={handleTogglePickMode}
            onSelectElement={(idx) => handleSelectElement(idx)}
          />

          <FloatingDevTools
            title={`WeDebug · ${activeModule.label}`}
            isPickMode={activeTab.isPickMode}
            onTogglePickMode={handleTogglePickMode}
            onDockSplit={() => handleChangeLayoutMode('split')}
            onCloseFloating={() => handleChangeLayoutMode('standard')}
          >
            <DevToolsTabs
              activeModuleId={activeModule.id}
              onSelectModule={selectModule}
              report={activeTab.report}
            />
            <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--wd-bg-canvas)] p-4">
              {inspectorBody}
            </div>
          </FloatingDevTools>
        </div>
      )}

      <footer
        aria-label="Status bar"
        className="flex h-[24px] shrink-0 items-center justify-between gap-3 border-t border-[var(--wd-border-subtle)] bg-[var(--wd-bg-chrome)] px-3 text-[11px] leading-none"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[var(--wd-text-secondary)]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                activeTab.isLoading
                  ? 'bg-[var(--wd-status-warn)]'
                  : activeTab.report
                    ? 'bg-[var(--wd-status-info)]'
                    : 'bg-[var(--wd-text-muted)]'
              }`}
            />
            {activeTab.isLoading
              ? 'Inspecting'
              : activeTab.report
                ? activeTab.report.source === 'snapshot'
                  ? 'Snapshot'
                  : 'Static Scan'
                : 'Ready'}
          </span>
          {activeTab.report && (
            <span className="truncate font-mono text-[var(--wd-text-muted)]">
              {extractHostLabel(activeTab.report.finalUrl)}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3 font-mono text-[var(--wd-text-muted)]">
          {activeTab.report && (
            <span className="hidden sm:inline">
              {activeTab.report.statusCode} · {formatMs(activeTab.report.ttfbMs)} · {activeTab.report.domElementCount} nodes
            </span>
          )}
          <span className="text-[var(--wd-text-secondary)]">v{APP_INFO.fullVersion}</span>
        </div>
      </footer>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-9 z-50 rounded-[var(--wd-radius-md)] border border-[var(--wd-border-strong)] bg-[var(--wd-bg-surface)] px-3.5 py-2 text-[12px] font-medium text-[var(--wd-text-primary)] shadow-sm"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
