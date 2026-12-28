import { useCallback, useMemo, useState } from 'react';
import { Button, FilterTabs, Icon, KeyValueList, PanelHeader, SearchField } from '../components/ui';
import type { ModuleContextProps, SimulatorModule } from '../core/types';

interface LocalEntry {
  key: string;
  value: string;
  sizeBytes: number;
}

function readOwnLocalStorage(): LocalEntry[] {
  const entries: LocalEntry[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const v = window.localStorage.getItem(k) ?? '';
      entries.push({ key: k, value: v, sizeBytes: new TextEncoder().encode(k + v).length });
    }
  } catch {
    // Storage restricted
  }
  return entries.sort((a, b) => a.key.localeCompare(b.key));
}

function StorageView({ report }: ModuleContextProps) {
  const [tab, setTab] = useState<'overview' | 'keys' | 'pwa' | 'app'>('overview');
  const [query, setQuery] = useState('');
  const [appStorage, setAppStorage] = useState<LocalEntry[]>(() => readOwnLocalStorage());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const refreshAppStorage = useCallback(() => {
    setAppStorage(readOwnLocalStorage());
  }, []);

  const filteredRefKeys = useMemo(() => {
    const list = report?.storage.referencedKeys ?? [];
    const q = query.trim().toLowerCase();
    return q ? list.filter((k) => k.toLowerCase().includes(q)) : list;
  }, [report, query]);

  const filteredAppStorage = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? appStorage.filter((e) => e.key.toLowerCase().includes(q) || e.value.toLowerCase().includes(q))
      : appStorage;
  }, [appStorage, query]);

  if (!report) return null;

  const { storage } = report;

  const overviewRows = [
    {
      key: 'Inspection Mode',
      value: 'Static HTML / Inline Script Scan (native Windows app adds live CDP localStorage, sessionStorage, IndexedDB, Cache Storage & Quota)',
      note: 'Mode',
    },
    {
      key: 'Storage APIs Detected',
      value: storage.apisDetected.length ? storage.apisDetected.join(', ') : 'None referenced in inline scripts',
      note: String(storage.apisDetected.length),
    },
    {
      key: 'Referenced Keys',
      value: storage.referencedKeys.length ? storage.referencedKeys.join(', ') : 'No literal storage keys found in inline scripts',
      note: `${storage.referencedKeys.length} key(s)`,
    },
    {
      key: 'Response Cookies',
      value: `${storage.cookieHeaderCount} Set-Cookie header(s) received`,
      note: 'Cookies',
    },
    {
      key: 'Service Worker',
      value: storage.hasServiceWorkerHint ? 'serviceWorker.register() detected' : 'No inline registration detected',
      note: 'PWA',
    },
    {
      key: 'Web App Manifest',
      value: storage.manifestUrl || 'Not declared',
      note: 'PWA',
    },
  ];

  const pwaRows = [
    {
      key: 'Web App Manifest',
      value: storage.manifestUrl || 'Missing <link rel="manifest">',
      note: storage.manifestUrl ? 'Declared' : 'Info',
    },
    {
      key: 'Service Worker Registration',
      value: storage.hasServiceWorkerHint ? 'Inline serviceWorker.register() found' : 'Not detected in inline HTML/JS',
      note: storage.hasServiceWorkerHint ? 'Detected' : 'Static',
    },
    {
      key: 'Cache Storage API',
      value: storage.apisDetected.includes('Cache Storage') ? 'Referenced in inline script' : 'Not referenced statically',
      note: 'Cache',
    },
    {
      key: 'IndexedDB API',
      value: storage.apisDetected.includes('IndexedDB') ? 'Referenced in inline script' : 'Not referenced statically',
      note: 'Database',
    },
    {
      key: 'Live Quota & Cache Names',
      value: 'Use Attach CDP in wedebug-native/ to read Storage.getUsageAndQuota, indexedDB.databases(), and caches.keys().',
      note: 'Windows CDP',
    },
  ];

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDeleteAppKey = (key: string) => {
    try {
      window.localStorage.removeItem(key);
      refreshAppStorage();
    } catch {
      // Storage restricted
    }
  };

  return (
    <div className="space-y-5">
      <PanelHeader
        title="Storage"
        subtitle="Target storage APIs, referenced keys, PWA/cache checklist, and WeDebug app localStorage inspector."
        actions={
          tab === 'keys' || tab === 'app' ? (
            <div className="flex items-center gap-2">
              <SearchField value={query} onChange={setQuery} placeholder="Filter keys..." />
              {tab === 'app' && (
                <Button size="sm" variant="secondary" onClick={refreshAppStorage}>
                  <Icon name="refresh" size="xs" />
                  <span>Refresh</span>
                </Button>
              )}
            </div>
          ) : undefined
        }
      />

      <FilterTabs
        value={tab}
        onChange={(next) => {
          setTab(next as typeof tab);
          setQuery('');
          if (next === 'app') refreshAppStorage();
        }}
        options={[
          { id: 'overview', label: 'Overview', count: overviewRows.length },
          { id: 'keys', label: 'Referenced Keys', count: storage.referencedKeys.length },
          { id: 'pwa', label: 'PWA & Cache', count: pwaRows.length },
          { id: 'app', label: 'App Local Storage', count: appStorage.length },
        ]}
      />

      {tab === 'overview' && <KeyValueList rows={overviewRows} monoValues={false} />}

      {tab === 'keys' && (
        filteredRefKeys.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-[var(--wd-text-muted)]">
            No literal storage keys matched in inline scripts. Use Attach CDP in `wedebug-native/` for live origin keys.
          </p>
        ) : (
          <div className="divide-y divide-[var(--wd-border-subtle)] rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)]">
            {filteredRefKeys.map((keyName) => (
              <div key={keyName} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="wd-mono min-w-0 truncate text-[12px] text-[var(--wd-text-primary)]">{keyName}</span>
                <Button size="sm" variant="ghost" onClick={() => void handleCopy(keyName, keyName)}>
                  <Icon name={copiedKey === keyName ? 'check' : 'copy'} size="xs" />
                  <span>{copiedKey === keyName ? 'Copied' : 'Copy'}</span>
                </Button>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'pwa' && <KeyValueList rows={pwaRows} monoValues={false} />}

      {tab === 'app' && (
        <div className="space-y-3">
          <p className="text-[12px] text-[var(--wd-text-secondary)]">
            Showing WeDebug simulator&apos;s own browser <span className="wd-mono">localStorage</span> (separate from the inspected remote website).
          </p>
          {filteredAppStorage.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[var(--wd-text-muted)]">
              No matching keys in WeDebug localStorage.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)]">
              <table className="w-full min-w-[540px] text-left text-[12px]">
                <thead className="border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] text-[11px] text-[var(--wd-text-muted)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Key</th>
                    <th className="px-3 py-2 font-medium">Value</th>
                    <th className="px-3 py-2 text-right font-medium">Bytes</th>
                    <th className="px-3 py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--wd-border-subtle)]">
                  {filteredAppStorage.map((entry) => (
                    <tr key={entry.key} className="hover:bg-[var(--wd-bg-surface-alt)]">
                      <td className="wd-mono whitespace-nowrap px-3 py-2 font-semibold text-[var(--wd-text-primary)]">
                        {entry.key}
                      </td>
                      <td className="wd-mono max-w-[300px] truncate px-3 py-2 text-[var(--wd-text-secondary)]" title={entry.value}>
                        {entry.value}
                      </td>
                      <td className="wd-mono whitespace-nowrap px-3 py-2 text-right text-[var(--wd-text-muted)]">
                        {entry.sizeBytes}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button size="sm" variant="ghost" onClick={() => void handleCopy(entry.value, `app-${entry.key}`)}>
                            <Icon name={copiedKey === `app-${entry.key}` ? 'check' : 'copy'} size="xs" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleDeleteAppKey(entry.key)} aria-label={`Delete ${entry.key}`}>
                            <Icon name="close" size="xs" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const storageModule: SimulatorModule = {
  id: 'storage',
  label: 'Storage',
  group: 'Inspector',
  description: 'Target storage APIs, referenced keys, PWA/cache checks, and WeDebug localStorage manager.',
  requiresReport: true,
  getCount: (report) =>
    report ? String(report.storage.apisDetected.length + report.storage.referencedKeys.length) : '',
  render: (props) => <StorageView {...props} />,
};
