import { type FormEvent, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserChrome } from './components/layout/BrowserChrome';
import { FloatingDevTools } from './components/layout/FloatingDevTools';
import { type DockPosition, FloatingDock } from './components/layout/FloatingDock';
import { InspectPreviewPane } from './components/layout/InspectPreviewPane';
import { Sidebar } from './components/layout/Sidebar';
import { AppLogo, Button, Icon, MetricStrip, SkeletonRows } from './components/ui';
import { downloadJson, formatBytes, formatMs } from './core/format';
import { SAMPLE_SNAPSHOT } from './core/sampleReport';
import type { BrowserTabState, InspectLayoutMode, InspectionReport } from './core/types';
import { APP_INFO } from './core/version';
import { moduleRegistry } from './registry/moduleRegistry';
import { findNavEntry, type NavLayoutMode } from './registry/navGroups';

const MAX_RECENT_URLS = 8;

interface RecentUrlEntry {
  url: string;
  updatedAt: number;
}

function canonicalUrlKey(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const defaultPort =
      (parsed.protocol === 'http:' && parsed.port === '80') ||
      (parsed.protocol === 'https:' && parsed.port === '443');
    const port = !parsed.port || defaultPort ? '' : `:${parsed.port}`;
    const path = parsed.pathname.replace(/\/+$/, '');
    return `${host}${port}${path}${parsed.search}`.toLowerCase();
  } catch {
    return trimmed.replace(/\/+$/, '').toLowerCase();
  }
}

function normalizeRecentUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function dedupRecentEntries(raw: unknown): RecentUrlEntry[] {
  if (!Array.isArray(raw)) return [];
  const map = new Map<string, RecentUrlEntry>();
  for (const item of raw) {
    let url = '';
    let updatedAt = 0;
    if (typeof item === 'string') {
      url = normalizeRecentUrl(item);
    } else if (item && typeof item === 'object' && typeof (item as { url?: unknown }).url === 'string') {
      url = normalizeRecentUrl((item as { url: string }).url);
      const rawTs = (item as { updatedAt?: unknown }).updatedAt;
      updatedAt = typeof rawTs === 'number' && Number.isFinite(rawTs) ? rawTs : 0;
    }
    const key = canonicalUrlKey(url);
    if (!key) continue;
    const prev = map.get(key);
    if (!prev || updatedAt > prev.updatedAt) {
      map.set(key, { url, updatedAt });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_RECENT_URLS);
}

function formatRelativeTime(updatedAt: number): string {
  if (!updatedAt) return 'Recent';
  const diffSec = Math.floor((Date.now() - updatedAt) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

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
    inspectorOpen: false,
    isPickMode: false,
    selectedElementIndex: null,
  };
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('wd-theme');
    return saved ? saved === 'dark' : true;
  });
  const [navMode, setNavMode] = useState<NavLayoutMode>(() => {
    const saved = localStorage.getItem('wd-nav-mode');
    return saved === 'sidebar' ? 'sidebar' : 'dock';
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    const saved = localStorage.getItem('wd-sidebar');
    return saved ? saved !== 'closed' : true;
  });
  const [dockPos, setDockPos] = useState<DockPosition>(() => {
    try {
      const saved = localStorage.getItem('wd-dock-pos');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<DockPosition>;
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return { x: parsed.x, y: parsed.y };
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
    return { x: 0, y: 0 };
  });
  const [dockMinimized, setDockMinimized] = useState<boolean>(() => {
    return localStorage.getItem('wd-dock-min') === '1';
  });
  const mainAreaRef = useRef<HTMLDivElement | null>(null);
  const [accent, setAccent] = useState<string>(() => localStorage.getItem('wd-accent') || 'cobalt');
  const [cdpPort, setCdpPort] = useState<string>('9222');
  const [recentUrls, setRecentUrls] = useState<RecentUrlEntry[]>(() => {
    try {
      const saved = localStorage.getItem('wd-history');
      if (saved) {
        return dedupRecentEntries(JSON.parse(saved));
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
    localStorage.setItem('wd-nav-mode', navMode);
  }, [navMode]);

  useEffect(() => {
    localStorage.setItem('wd-sidebar', sidebarOpen ? 'open' : 'closed');
  }, [sidebarOpen]);

  useEffect(() => {
    localStorage.setItem('wd-dock-pos', JSON.stringify(dockPos));
  }, [dockPos]);

  useEffect(() => {
    localStorage.setItem('wd-dock-min', dockMinimized ? '1' : '0');
  }, [dockMinimized]);

  useEffect(() => {
    const root = document.documentElement;
    if (accent === 'cobalt') {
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
    const normalized = normalizeRecentUrl(url);
    const key = canonicalUrlKey(normalized);
    if (!key) return;
    const now = Date.now();
    setRecentUrls((prev) =>
      [
        { url: normalized, updatedAt: now },
        ...prev.filter((item) => canonicalUrlKey(item.url) !== key),
      ].slice(0, MAX_RECENT_URLS),
    );
  }, []);

  const updateTab = useCallback((tabId: number, updater: (prev: BrowserTabState) => BrowserTabState) => {
    setTabs((prev) => prev.map((tab) => (tab.id === tabId ? updater(tab) : tab)));
  }, []);

  const inspectUrlInTab = useCallback(
    async (tabId: number, rawUrl: string, pushHistory = true, hardReload = false) => {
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
          body: JSON.stringify({ url: normalizedUrl, hardReload }),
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
            inspectorOpen: t.layoutMode === 'split',
            activeModuleId: mod && mod.group === 'Project' ? 'overview' : t.activeModuleId,
          };
        });
        if (hardReload) {
          showToast('Hard reloaded (cache bypassed)');
        }
      } catch (err) {
        updateTab(tabId, (t) => ({
          ...t,
          isLoading: false,
          error: err instanceof Error ? err.message : 'Unable to inspect that website right now.',
        }));
      }
    },
    [recordRecentUrl, showToast, updateTab],
  );

  const handleSubmitAddressBar = (e: FormEvent) => {
    e.preventDefault();
    const typed = activeTab.urlInput.trim();
    const normalizedTyped = typed ? (/^https?:\/\//i.test(typed) ? typed : `https://${typed}`) : '';
    const loadedUrl = activeTab.report?.finalUrl || '';

    // If the user clicks Inspect on the already-loaded preview URL, open the relative tool popup!
    if (activeTab.report && normalizedTyped && normalizedTyped.replace(/\/+$/, '') === loadedUrl.replace(/\/+$/, '')) {
      updateTab(activeTab.id, (t) => ({
        ...t,
        inspectorOpen: true,
        layoutMode: t.layoutMode === 'split' ? 'split' : 'floating',
      }));
      return;
    }

    void inspectUrlInTab(activeTab.id, activeTab.urlInput, true);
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
    void inspectUrlInTab(activeTab.id, activeTab.urlInput, false, false);
  };

  const handleHardReload = () => {
    if (!activeTab.urlInput.trim()) return;
    void inspectUrlInTab(activeTab.id, activeTab.urlInput, false, true);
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
      layoutMode: 'standard',
      inspectorOpen: false,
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
      updateTab(activeTab.id, (t) => {
        // When a website preview is loaded, clicking any tool opens it in the relative popup modal (or switches it in split view)
        if (t.report) {
          if (t.layoutMode === 'split') {
            return { ...t, activeModuleId: moduleId, inspectorOpen: true };
          }
          if (t.inspectorOpen && t.layoutMode === 'floating' && t.activeModuleId === moduleId) {
            return { ...t, inspectorOpen: false, layoutMode: 'standard' };
          }
          return {
            ...t,
            activeModuleId: moduleId,
            inspectorOpen: true,
            layoutMode: 'floating',
          };
        }
        return { ...t, activeModuleId: moduleId, inspectorOpen: false };
      });
    },
    [activeTab.id, updateTab],
  );

  const handleAttachCdp = useCallback(() => {
    selectModule('remote');
    showToast(`Live CDP loopback attach on port ${cdpPort || '9222'} runs in the native Windows app.`);
  }, [cdpPort, selectModule, showToast]);

  const handleChangeLayoutMode = useCallback(
    (mode: InspectLayoutMode) => {
      updateTab(activeTab.id, (t) => {
        if (mode === 'floating') {
          return { ...t, layoutMode: 'floating', inspectorOpen: true };
        }
        if (mode === 'split') {
          return { ...t, layoutMode: 'split', inspectorOpen: true };
        }
        return { ...t, layoutMode: 'standard', inspectorOpen: false, isPickMode: false };
      });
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
      };
    });
    showToast('Click any block in DOM Map to inspect it in the Elements popup (Alt+I).');
  }, [activeTab.id, showToast, updateTab]);

  const handleSelectElement = useCallback(
    (index: number | null) => {
      updateTab(activeTab.id, (t) => ({
        ...t,
        selectedElementIndex: index,
        activeModuleId: index !== null ? 'elements' : t.activeModuleId,
        inspectorOpen: index !== null ? true : t.inspectorOpen,
        layoutMode:
          index !== null && t.layoutMode !== 'split' ? 'floating' : t.layoutMode,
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
    navMode,
    onChangeNavMode: setNavMode,
  };

  const showStartView = activeModule.requiresReport && !activeTab.report && !activeTab.isLoading;
  const activeNavEntry = useMemo(() => findNavEntry(activeModule.id), [activeModule.id]);
  const effectiveLayout: InspectLayoutMode = !activeTab.report
    ? 'standard'
    : activeTab.layoutMode === 'split'
      ? 'split'
      : activeTab.inspectorOpen
        ? 'floating'
        : 'standard';
  const navHighlighted = !activeTab.report || activeTab.inspectorOpen || activeTab.layoutMode === 'split';

  const inspectorBody = (
    <div className="flex w-full flex-col gap-5">
      {activeTab.error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-[8px] border border-[var(--wd-status-error)]/50 bg-[var(--fill)] px-4 py-3 text-[12.5px] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <Icon name="error" size="md" className="mt-0.5 text-[var(--wd-status-error)]" />
            <div>
              <span className="font-semibold text-[var(--wd-status-error)]">Error · </span>
              <span className="text-[var(--text)]">{activeTab.error}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="raised" size="sm" onClick={handleReload}>
              Retry
            </Button>
            <Button variant="secondary" size="sm" onClick={handleLoadSnapshot}>
              Open snapshot
            </Button>
          </div>
        </div>
      )}

      {activeTab.report &&
        activeModule.group === 'Inspector' &&
        !activeTab.isLoading &&
        (effectiveLayout !== 'floating' || activeModule.id === 'overview') && (
          <MetricStrip items={metrics} />
        )}

      {activeTab.isLoading && activeModule.requiresReport ? (
        <SkeletonRows rows={7} />
      ) : showStartView ? (
        <section className="mx-auto flex w-full max-w-[540px] flex-col items-center gap-4 py-12 text-center">
          <AppLogo size={72} />

          <div className="flex flex-col items-center gap-1.5">
            <h1 className="text-[28px] leading-tight font-bold tracking-[-0.02em] text-[var(--text)]">
              WeDebug
            </h1>
            <p className="text-[14px] font-normal text-[var(--muted)]">
              Enter a website URL above to preview and inspect.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button
              variant="raised"
              size="sm"
              onClick={() => void inspectUrlInTab(activeTab.id, 'https://example.com', true)}
            >
              example.com
            </Button>
            <Button
              variant="raised"
              size="sm"
              onClick={() => void inspectUrlInTab(activeTab.id, 'https://rust-lang.org', true)}
            >
              rust-lang.org
            </Button>
          </div>

          <div className="pt-1 text-[11px] text-[var(--muted)]">
            v{APP_INFO.fullVersion}
          </div>

          {recentUrls.length > 0 && (
            <div className="mt-4 w-full max-w-[480px] border-t border-[var(--line)] pt-4 text-left">
              <div className="mb-1.5 flex items-center justify-between px-2">
                <span className="text-[11px] font-semibold text-[var(--muted)]">
                  Recent URLs
                </span>
                <button
                  type="button"
                  onClick={() => setRecentUrls([])}
                  className="wd-focus rounded-[6px] px-1.5 py-0.5 text-[11px] text-[var(--muted)] transition-colors hover:bg-[var(--fill)] hover:text-[var(--text)]"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-col gap-0.5">
                {recentUrls.map((entry) => (
                  <button
                    key={canonicalUrlKey(entry.url)}
                    type="button"
                    onClick={() => void inspectUrlInTab(activeTab.id, entry.url, true)}
                    className="wd-focus flex w-full items-center justify-between gap-3 rounded-[7px] px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--fill)]"
                  >
                    <span className="wd-mono min-w-0 flex-1 truncate text-[12px] text-[var(--text)]">
                      {entry.url}
                    </span>
                    <span className="shrink-0 text-[11px] text-[var(--muted)]">
                      {formatRelativeTime(entry.updatedAt)}
                    </span>
                    <Icon name="arrow-right" size="sm" className="shrink-0 text-[var(--muted)]" />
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
    <div className="flex h-screen overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      {navMode === 'sidebar' && !showStartView && (
        <Sidebar
          open={sidebarOpen}
          activeModuleId={activeModule.id}
          isHighlighted={navHighlighted}
          onSelectModule={selectModule}
          report={activeTab.report}
          onBrandClick={() => {
            if (activeTab.report) {
              handleChangeLayoutMode('standard');
            } else {
              selectModule('overview');
            }
          }}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <BrowserChrome
          tabs={tabs}
          activeTab={activeTab}
          addressInputRef={addressInputRef}
          navMode={navMode}
          onChangeNavMode={setNavMode}
          onResetDock={() => setDockPos({ x: 0, y: 0 })}
          onOpenProject={() => selectModule('project')}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          cdpPort={cdpPort}
          onCdpPortChange={setCdpPort}
          onAttachCdp={handleAttachCdp}
          onSelectTab={setActiveTabId}
          onCloseTab={handleCloseTab}
          onNewTab={handleNewTab}
          onBack={handleBack}
          onForward={handleForward}
          onReload={handleReload}
          onHardReload={handleHardReload}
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

        {!activeTab.report && (
          <div ref={mainAreaRef} className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <main
              className={`min-h-0 min-w-0 flex-1 overflow-y-auto bg-[var(--bg)] px-6 pt-6 ${
                navMode === 'dock' && !showStartView ? 'pb-[88px]' : 'pb-6'
              } ${showStartView ? 'flex items-center justify-center' : ''}`}
            >
              <div className="mx-auto w-full max-w-[1040px]">{inspectorBody}</div>
            </main>

            {navMode === 'dock' && !showStartView && (
              <FloatingDock
                activeModuleId={activeModule.id}
                isHighlighted={navHighlighted}
                onSelectModule={selectModule}
                position={dockPos}
                onPositionChange={setDockPos}
                minimized={dockMinimized}
                onToggleMinimized={() => setDockMinimized((prev) => !prev)}
                containerRef={mainAreaRef}
              />
            )}
          </div>
        )}

        {activeTab.report && effectiveLayout !== 'split' && (
          <div ref={mainAreaRef} className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {/* Full-viewport Preview First */}
            <InspectPreviewPane
              report={activeTab.report}
              selectedElementIndex={activeTab.selectedElementIndex}
              isPickMode={activeTab.isPickMode}
              onTogglePickMode={handleTogglePickMode}
              onSelectElement={(idx) => handleSelectElement(idx)}
              dockVisible={navMode === 'dock'}
            />

            {/* Quick hint CTA button when preview is unobstructed (Sidebar mode only, or always compact in top-right? Keep clean — Dock is right below!) */}
            {effectiveLayout === 'floating' && (
              <FloatingDevTools
                title={activeModule.label}
                subtitle={extractHostLabel(activeTab.report.finalUrl)}
                icon={activeNavEntry.icon}
                navMode={navMode}
                containerRef={mainAreaRef}
                isPickMode={activeTab.isPickMode}
                onTogglePickMode={handleTogglePickMode}
                onDockSplit={() => handleChangeLayoutMode('split')}
                onClose={() => handleChangeLayoutMode('standard')}
              >
                <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--bg)] p-4 sm:p-5">
                  {inspectorBody}
                </div>
              </FloatingDevTools>
            )}

            {navMode === 'dock' && (
              <FloatingDock
                activeModuleId={activeModule.id}
                isHighlighted={navHighlighted}
                onSelectModule={selectModule}
                position={dockPos}
                onPositionChange={setDockPos}
                minimized={dockMinimized}
                onToggleMinimized={() => setDockMinimized((prev) => !prev)}
                containerRef={mainAreaRef}
              />
            )}
          </div>
        )}

        {activeTab.report && effectiveLayout === 'split' && (
          <div
            ref={splitContainerRef}
            className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row"
          >
            <section
              style={{ flexBasis: `${splitPercent}%` }}
              className="flex min-h-[260px] min-w-0 flex-1 flex-col border-b border-[var(--line)] lg:flex-none lg:border-r lg:border-b-0"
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
              className="hidden w-[5px] shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--accent)]/25 lg:block"
            />

            <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg)]">
              <div className="flex h-[40px] shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--bar)] px-3">
                <div className="flex min-w-0 items-center gap-2">
                  <Icon name={activeNavEntry.icon} size="sm" className="text-[var(--accent)]" />
                  <span className="truncate text-[13px] font-semibold text-[var(--text)]">
                    {activeModule.label}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleChangeLayoutMode('floating')}
                  >
                    Popup
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleChangeLayoutMode('standard')}
                    aria-label="Close split view"
                    title="Close split view"
                    className="wd-focus inline-flex h-[26px] w-[26px] items-center justify-center rounded-[6px] text-[var(--muted)] transition-colors hover:bg-[var(--danger)] hover:text-white"
                  >
                    <Icon name="close" size="sm" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                {inspectorBody}
              </div>
            </section>
          </div>
        )}

        <footer
          aria-label="Status bar"
          className="flex h-[24px] shrink-0 items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--bar)] px-3 text-[11px] leading-none"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[var(--muted)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeTab.isLoading
                    ? 'bg-[var(--wd-status-warn)]'
                    : activeTab.report
                      ? 'bg-[var(--accent)]'
                      : 'bg-[var(--muted)]'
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
              <span className="wd-mono truncate text-[var(--muted)]">
                {extractHostLabel(activeTab.report.finalUrl)}
              </span>
            )}
          </div>

          <div className="wd-tabular flex shrink-0 items-center gap-3 text-[var(--muted)]">
            {activeTab.report && (
              <span className="wd-mono hidden sm:inline">
                {activeTab.report.statusCode} · {formatMs(activeTab.report.ttfbMs)} · {activeTab.report.domElementCount} nodes
              </span>
            )}
            <span>v{APP_INFO.fullVersion}</span>
          </div>
        </footer>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-9 z-50 rounded-[8px] border border-[var(--line)] bg-[var(--raised)] px-3.5 py-2 text-[12px] font-medium text-[var(--text)]"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
