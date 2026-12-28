import { useEffect, useState } from 'react';
import { formatBytes } from '../core/format';
import type { ModuleContextProps, NativeFileSummary, SimulatorModule } from '../core/types';
import { CodeViewer, Icon, PanelHeader, SkeletonRows } from '../components/ui';

function NativeSourceView(_props: ModuleContextProps) {
  const [files, setFiles] = useState<NativeFileSummary[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('Cargo.toml');
  const [content, setContent] = useState<string>('');
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [loadingFile, setLoadingFile] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/native-files')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load project files'))))
      .then((data: { files: NativeFileSummary[] }) => {
        if (!active) return;
        setFiles(data.files || []);
        const preferred =
          data.files.find((f) => f.path === 'ui/styles/global.slint') ||
          data.files.find((f) => f.path === 'src/registry/mod.rs') ||
          data.files[0];
        if (preferred) setSelectedPath(preferred.path);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load Rust + Slint files.');
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    let active = true;
    setLoadingFile(true);
    fetch(`/api/native-file?path=${encodeURIComponent(selectedPath)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Could not read file'))))
      .then((data: { content: string }) => {
        if (active) setContent(data.content);
      })
      .catch((err) => {
        if (active) setContent(`// ${err instanceof Error ? err.message : 'Failed to load file'}`);
      })
      .finally(() => {
        if (active) setLoadingFile(false);
      });
    return () => {
      active = false;
    };
  }, [selectedPath]);

  if (loadingList) return <SkeletonRows rows={6} />;

  return (
    <div className="space-y-5">
      <PanelHeader
        title="Main Project: Rust + Slint (wedebug-native/)"
        subtitle="Browse the real native Windows application source code directly. This React app is only the interactive simulator."
      />

      {error ? (
        <p className="text-sm text-[var(--wd-status-error)]">{error}</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
          <div className="max-h-[460px] overflow-y-auto rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-canvas)] p-1.5">
            {files.map((file) => {
              const active = file.path === selectedPath;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`wd-focus flex w-full items-center justify-between gap-2 rounded-[var(--wd-radius-sm)] px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-[var(--wd-accent-soft)] font-medium text-[var(--wd-accent)]'
                      : 'text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Icon name="file-code" size="sm" />
                    <span className="wd-mono truncate">{file.path}</span>
                  </span>
                  <span className="wd-mono shrink-0 text-[11px] text-[var(--wd-text-muted)]">
                    {formatBytes(file.size)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="min-w-0">
            {loadingFile ? (
              <SkeletonRows rows={8} />
            ) : (
              <CodeViewer
                code={content}
                filename={`wedebug-native/${selectedPath}`}
                maxHeightClass="max-h-[460px]"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export const nativeSourceModule: SimulatorModule = {
  id: 'native-source',
  label: 'Rust + Slint Code',
  group: 'Project',
  description: 'Read-only browser for the main wedebug-native Windows codebase.',
  requiresReport: false,
  getCount: () => 'main',
  render: (props) => <NativeSourceView {...props} />,
};
