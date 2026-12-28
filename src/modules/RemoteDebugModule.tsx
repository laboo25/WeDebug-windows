import { useState } from 'react';
import { Button, CodeViewer, FilterTabs, Icon, KeyValueList, PanelHeader } from '../components/ui';
import type { ModuleContextProps, SimulatorModule } from '../core/types';

type RemoteTargetPlatform = 'android-chrome' | 'android-webview' | 'ios-safari' | 'desktop';

const PORT_PRESETS = ['9222', '9223', '9333'] as const;

function RemoteDebugView({ isDark: _isDark }: ModuleContextProps) {
  const [platform, setPlatform] = useState<RemoteTargetPlatform>('android-webview');
  const [port, setPort] = useState<string>('9222');
  const [appPid, setAppPid] = useState<string>('<PID>');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const safePort = (() => {
    const parsed = Number.parseInt(port, 10);
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535 ? String(parsed) : '9222';
  })();

  const safePid = appPid.trim() || '<PID>';

  const copyCommand = async (cmd: string, id: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const platformConfig: Record<
    RemoteTargetPlatform,
    {
      title: string;
      summary: string;
      steps: { step: string; title: string; detail: string }[];
      commands: { label: string; cmd: string }[];
    }
  > = {
    'android-webview': {
      title: 'Android Mobile App (WebView / Capacitor / React Native)',
      summary: 'Inspect any debuggable Android app WebView over USB using free Android Platform-Tools (adb) + loopback CDP.',
      steps: [
        {
          step: '1',
          title: 'Enable USB Debugging & WebView Debugging',
          detail: 'Turn on Developer Options → USB Debugging on your phone. In debug builds of your Android app, enable WebView.setWebContentsDebuggingEnabled(true).',
        },
        {
          step: '2',
          title: 'Find WebView Socket & Forward Port',
          detail: 'Connect your phone via USB, list connected devices, find the active webview_devtools_remote_<PID> socket, and forward it to 127.0.0.1.',
        },
        {
          step: '3',
          title: 'Scan & Attach in WeDebug Windows App',
          detail: `Open the Remote tab in wedebug-native/, set port ${safePort}, click Scan Targets, and click Attach next to your mobile app WebView.`,
        },
      ],
      commands: [
        { label: '1. Verify USB device', cmd: 'adb devices -l' },
        { label: '2. Find active app WebView PID', cmd: 'adb shell grep -a webview_devtools_remote /proc/net/unix' },
        { label: `3. Forward app WebView to port ${safePort}`, cmd: `adb forward tcp:${safePort} localabstract:webview_devtools_remote_${safePid}` },
      ],
    },
    'android-chrome': {
      title: 'Android Chrome Mobile Browser',
      summary: 'Debug live mobile websites opened in Chrome on your Android phone over USB (zero heavy engine bundled).',
      steps: [
        {
          step: '1',
          title: 'Connect Android Phone via USB',
          detail: 'Enable USB Debugging on your Android phone, plug it into your Windows PC, and tap Allow on the USB prompt.',
        },
        {
          step: '2',
          title: 'Forward Chrome DevTools Socket',
          detail: `Open Chrome on your phone with the website loaded, then run the adb forward command to expose mobile tabs on 127.0.0.1:${safePort}.`,
        },
        {
          step: '3',
          title: 'Pick Mobile Tab & Inspect',
          detail: `Click Scan Targets in the WeDebug Windows app (port ${safePort}) and attach to any open mobile Chrome tab.`,
        },
      ],
      commands: [
        { label: '1. Verify USB device', cmd: 'adb devices -l' },
        { label: `2. Forward Chrome Android to port ${safePort}`, cmd: `adb forward tcp:${safePort} localabstract:chrome_devtools_remote` },
      ],
    },
    'ios-safari': {
      title: 'iOS Safari / WKWebView (via Free Open-Source Proxy)',
      summary: 'Use the free open-source ios-webkit-debug-proxy tool on Windows to bridge iPhone Web Inspector traffic to WeDebug.',
      steps: [
        {
          step: '1',
          title: 'Enable Web Inspector on iPhone',
          detail: 'On iOS go to Settings → Safari → Advanced → enable Web Inspector, then connect your iPhone over USB and tap Trust.',
        },
        {
          step: '2',
          title: 'Start ios-webkit-debug-proxy',
          detail: `Run the open-source proxy to expose iOS Safari / WKWebView debug targets on local port ${safePort}.`,
        },
        {
          step: '3',
          title: 'Scan & Attach in WeDebug',
          detail: `Open Remote in wedebug-native/, verify port ${safePort}, click Scan Targets, and attach to your iOS tab.`,
        },
      ],
      commands: [
        { label: 'Install (free via Scoop on Windows)', cmd: 'scoop install ios-webkit-debug-proxy' },
        { label: `Start bridge on port ${safePort}`, cmd: `ios_webkit_debug_proxy -c null:9221,:${safePort}` },
      ],
    },
    desktop: {
      title: 'Desktop Edge / Chrome / Brave',
      summary: 'Attach WeDebug directly to any browser already installed on your PC — no extra Chromium download required.',
      steps: [
        {
          step: '1',
          title: 'Launch Browser with Debugging Port',
          detail: `Start Edge, Chrome, or Brave with --remote-debugging-port=${safePort} pointing to the site you want to debug.`,
        },
        {
          step: '2',
          title: 'Scan Local Tabs',
          detail: `In wedebug-native/, enter port ${safePort} and click Scan Targets to list every open browser tab.`,
        },
        {
          step: '3',
          title: 'Attach & Inspect Live',
          detail: 'Select any tab to inspect live Elements, Console (+ JS Evaluate), Network failures, Cookies (redacted), and Storage.',
        },
      ],
      commands: [
        { label: 'Microsoft Edge (Windows)', cmd: `msedge.exe --remote-debugging-port=${safePort} https://example.com` },
        { label: 'Google Chrome (Windows)', cmd: `chrome.exe --remote-debugging-port=${safePort} https://example.com` },
        { label: 'Brave Browser (Windows)', cmd: `brave.exe --remote-debugging-port=${safePort} https://example.com` },
      ],
    },
  };

  const active = platformConfig[platform];

  const capabilityRows = [
    { key: 'Elements', value: 'Live DOM tree preview (depth 4) with tag attributes', note: 'Live CDP' },
    { key: 'Console', value: 'Live runtime logs, CORS/CSP/network Log entries, exceptions & JS Evaluate', note: 'Live CDP' },
    { key: 'Network', value: 'HTTP methods, status codes, MIME types, sizes & blocked/failed requests', note: 'Live CDP' },
    { key: 'Cookies', value: 'Domain, path, byte size, Secure/HttpOnly/SameSite & lifetime (values redacted)', note: 'Privacy Safe' },
    { key: 'Storage', value: 'localStorage/sessionStorage keys & sizes, IndexedDB, Cache Storage, SW & Quota', note: 'Live CDP' },
  ];

  return (
    <div className="space-y-6">
      <PanelHeader
        title="Remote Mobile & Device Debugging"
        subtitle="Connect Android apps (WebView), mobile Chrome, iOS Safari, or desktop browsers over loopback CDP — 0 MB bundled browser engine."
      />

      <div className="rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-4 py-3 text-[12px] text-[var(--wd-text-secondary)]">
        <span className="font-semibold text-[var(--wd-text-primary)]">Windows Native App Required for USB/ADB: </span>
        Browser previews cannot access USB-connected phones directly. Use the <span className="wd-mono text-[var(--wd-text-primary)]">Remote</span> tab inside <span className="wd-mono text-[var(--wd-text-primary)]">wedebug-native/</span> on Windows to run live <span className="wd-mono">Check ADB</span>, <span className="wd-mono">Scan Targets</span>, and one-click <span className="wd-mono">Attach</span>.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={platform}
          onChange={(v) => setPlatform(v as RemoteTargetPlatform)}
          options={[
            { id: 'android-webview', label: 'Android App (WebView)' },
            { id: 'android-chrome', label: 'Android Chrome' },
            { id: 'ios-safari', label: 'iOS Safari / WKWebView' },
            { id: 'desktop', label: 'Desktop Browser' },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-[var(--wd-text-muted)]">Port:</span>
          {PORT_PRESETS.map((preset) => (
            <Button
              key={preset}
              size="sm"
              variant={port === preset ? 'primary' : 'ghost'}
              onClick={() => setPort(preset)}
            >
              {preset}
            </Button>
          ))}
          <input
            type="text"
            inputMode="numeric"
            value={port}
            onChange={(e) => setPort(e.target.value.replace(/\D/g, '').slice(0, 5))}
            aria-label="Custom remote debugging port"
            placeholder="9222"
            className="wd-focus wd-mono h-8 w-20 rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-2 text-[11.5px] text-[var(--wd-text-primary)]"
          />
          {platform === 'android-webview' && (
            <input
              type="text"
              value={appPid}
              onChange={(e) => setAppPid(e.target.value.slice(0, 16))}
              aria-label="Android WebView process ID"
              placeholder="<PID>"
              className="wd-focus wd-mono h-8 w-24 rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-2 text-[11.5px] text-[var(--wd-text-primary)]"
            />
          )}
        </div>
      </div>

      <section className="space-y-4">
        <div>
          <h3 className="text-[14px] font-semibold text-[var(--wd-text-primary)]">{active.title}</h3>
          <p className="text-[12.5px] text-[var(--wd-text-secondary)]">{active.summary}</p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {active.steps.map((item) => (
            <div
              key={item.step}
              className="space-y-1.5 rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] p-4"
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--wd-accent)] text-[11px] font-semibold text-[var(--wd-accent-text)]">
                  {item.step}
                </span>
                <span className="text-[12.5px] font-semibold text-[var(--wd-text-primary)]">{item.title}</span>
              </div>
              <p className="text-[12px] leading-relaxed text-[var(--wd-text-secondary)]">{item.detail}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          {active.commands.map((entry) => (
            <div key={entry.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[var(--wd-text-muted)]">{entry.label}</span>
                <Button size="sm" variant="ghost" onClick={() => void copyCommand(entry.cmd, entry.label)}>
                  <Icon name={copiedId === entry.label ? 'check' : 'copy'} size="xs" />
                  <span>{copiedId === entry.label ? 'Copied' : 'Copy'}</span>
                </Button>
              </div>
              <CodeViewer code={entry.cmd} filename={entry.label} maxHeightClass="max-h-[120px]" />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
        <h3 className="text-[13px] font-semibold text-[var(--wd-text-primary)]">
          What You Can Debug on Attached Mobile Apps
        </h3>
        <KeyValueList rows={capabilityRows} monoValues={false} />
      </section>
    </div>
  );
}

export const remoteDebugModule: SimulatorModule = {
  id: 'remote',
  label: 'Remote',
  group: 'Inspector',
  description: 'Remote debugging from Android WebView apps, mobile Chrome, iOS Safari, and desktop browsers via free loopback CDP.',
  requiresReport: false,
  render: (props) => <RemoteDebugView {...props} />,
};
