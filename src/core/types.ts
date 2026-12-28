import type { ReactNode } from 'react';

export type Severity = 'error' | 'warn' | 'info' | 'pass';

export interface KeyValueEntry {
  key: string;
  value: string;
  note: string;
}

export interface DiagnosticEntry {
  severity: Severity;
  code: string;
  message: string;
  detail: string;
  category: string;
}

export interface AssetEntry {
  kind: 'Script' | 'Stylesheet' | 'Image' | 'Link';
  url: string;
  detail: string;
  scope: string;
}

export interface HeadingEntry {
  level: string;
  text: string;
}

export interface TagCountEntry {
  tag: string;
  count: number;
}

export interface RedirectHop {
  url: string;
  status: number;
}

export interface FrameworkSignal {
  name: string;
  category: 'UI Framework' | 'Meta-Framework' | 'Build Tool' | 'Router';
  evidence: string;
}

export interface ReactToolkitReport {
  renderingMode: 'SSR / Hydrated' | 'CSR / SPA Shell' | 'Static / Server HTML';
  detectedFrameworks: FrameworkSignal[];
  mountRoots: string[];
  inlineScriptCount: number;
  inlineScriptBytes: number;
  moduleScriptCount: number;
  preloadCount: number;
}

export interface StateSliceEntry {
  key: string;
  valueType: string;
  sizeBytes: number;
  childCount: number;
}

export interface ReduxToolkitReport {
  detectedMarkers: string[];
  sourceLabel: string;
  rawJsonPreview: string;
  totalBytes: number;
  slices: StateSliceEntry[];
  warnings: string[];
}

export interface LightroomImageEntry {
  url: string;
  alt: string;
  hasAlt: boolean;
  loading: string;
  hasDimensions: boolean;
  format: string;
}

export interface LightroomAuditCheck {
  group: 'Media' | 'Responsive' | 'Accessibility' | 'SEO' | 'Theme';
  severity: Severity;
  label: string;
  detail: string;
}

export interface LightroomToolsReport {
  viewportMeta: string;
  colorScheme: string;
  themeColor: string;
  extractedColors: string[];
  fontFamilies: string[];
  images: LightroomImageEntry[];
  checks: LightroomAuditCheck[];
}

export interface CookieFlagEntry {
  name: string;
  httpOnly: boolean;
  secure: boolean;
  sameSite: string;
}

export interface ServerDebugReport {
  originServer: string;
  poweredBy: string;
  detectedRuntimes: string[];
  edgeProvider: string;
  cacheControl: string;
  etag: string;
  corsAllowOrigin: string;
  corsAllowMethods: string;
  cookieFlags: CookieFlagEntry[];
  isJsonEndpoint: boolean;
  jsonPreview: string;
}

export interface ApiProbeResponse {
  method: string;
  url: string;
  finalUrl: string;
  statusCode: number;
  statusText: string;
  ttfbMs: number;
  totalMs: number;
  contentType: string;
  bodyBytes: number;
  truncated: boolean;
  headers: KeyValueEntry[];
  bodyPreview: string;
}

export interface InspectionReport {
  appVersion: string;
  source: 'live' | 'snapshot';
  inspectedAt: string;
  requestedUrl: string;
  finalUrl: string;
  statusCode: number;
  statusText: string;
  contentType: string;
  contentEncoding: string;
  ttfbMs: number;
  totalMs: number;
  transferBytes: number;
  truncated: boolean;
  redirectChain: RedirectHop[];
  pageTitle: string;
  metaDescription: string;
  lang: string;
  domElementCount: number;
  blockingScripts: number;
  issueCount: number;
  headers: KeyValueEntry[];
  metaTags: KeyValueEntry[];
  headings: HeadingEntry[];
  tagBreakdown: TagCountEntry[];
  assets: AssetEntry[];
  diagnostics: DiagnosticEntry[];
  htmlSnippet: string;
  reactToolkit: ReactToolkitReport;
  reduxToolkit: ReduxToolkitReport;
  lightroomTools: LightroomToolsReport;
  serverDebug: ServerDebugReport;
}

export interface NativeFileSummary {
  path: string;
  size: number;
}

export interface ModuleContextProps {
  report: InspectionReport | null;
  isLoading: boolean;
  error: string | null;
  onInspectUrl: (url: string) => void;
  onLoadSnapshot: () => void;
  accent: string;
  onAccentChange: (accent: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export type ModuleGroup = 'Inspector' | 'Project';

export interface SimulatorModule {
  id: string;
  label: string;
  group: ModuleGroup;
  description: string;
  getCount?: (report: InspectionReport | null) => string;
  requiresReport?: boolean;
  render: (props: ModuleContextProps) => ReactNode;
}
