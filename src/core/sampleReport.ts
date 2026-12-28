import type { InspectionReport } from './types';
import { APP_INFO } from './version';

/**
 * Built-in reference snapshot so users can explore every inspector module
 * even when running without outbound internet access.
 */
export const SAMPLE_SNAPSHOT: InspectionReport = {
  appVersion: APP_INFO.fullVersion,
  source: 'snapshot',
  inspectedAt: new Date().toISOString(),
  requestedUrl: 'https://example.org',
  finalUrl: 'https://example.org/',
  statusCode: 200,
  statusText: 'OK',
  contentType: 'text/html; charset=UTF-8',
  contentEncoding: 'br',
  ttfbMs: 142,
  totalMs: 188,
  transferBytes: 4820,
  truncated: false,
  redirectChain: [{ url: 'http://example.org', status: 301 }],
  pageTitle: 'Example Reference Document',
  metaDescription: 'Sample offline inspection snapshot matching the WeDebug Rust + Slint report schema.',
  lang: 'en',
  domElementCount: 46,
  blockingScripts: 1,
  issueCount: 3,
  headers: [
    { key: 'cache-control', value: 'public, max-age=3600', note: 'Caching' },
    { key: 'content-encoding', value: 'br', note: 'Payload' },
    { key: 'content-type', value: 'text/html; charset=UTF-8', note: 'Payload' },
    { key: 'referrer-policy', value: 'strict-origin-when-cross-origin', note: 'Security' },
    { key: 'strict-transport-security', value: 'max-age=31536000; includeSubDomains', note: 'Security' },
    { key: 'x-content-type-options', value: 'nosniff', note: 'Security' },
    { key: 'x-frame-options', value: 'DENY', note: 'Security' },
    { key: 'server', value: 'edge-proxy', note: 'General' },
  ],
  metaTags: [
    { key: 'charset', value: 'UTF-8', note: 'Meta' },
    { key: 'viewport', value: 'width=device-width, initial-scale=1.0', note: 'Meta' },
    { key: 'description', value: 'Sample offline inspection snapshot matching the WeDebug Rust + Slint report schema.', note: 'Meta' },
    { key: 'og:title', value: 'Example Reference Document', note: 'OpenGraph' },
    { key: 'twitter:card', value: 'summary_large_image', note: 'Twitter' },
  ],
  headings: [
    { level: 'H1', text: 'Example Reference Document' },
    { level: 'H2', text: 'Document Overview' },
    { level: 'H3', text: 'Network & Security Checks' },
    { level: 'H2', text: 'Resource Inventory' },
  ],
  tagBreakdown: [
    { tag: 'div', count: 14 },
    { tag: 'a', count: 8 },
    { tag: 'p', count: 6 },
    { tag: 'meta', count: 5 },
    { tag: 'h2', count: 2 },
    { tag: 'img', count: 2 },
    { tag: 'script', count: 2 },
    { tag: 'link', count: 1 },
  ],
  assets: [
    { kind: 'Stylesheet', url: 'https://example.org/assets/main.css', detail: 'all', scope: 'internal' },
    { kind: 'Script', url: 'https://example.org/assets/boot.js', detail: 'blocking', scope: 'internal' },
    { kind: 'Script', url: 'https://example.org/assets/app.js', detail: 'defer', scope: 'internal' },
    { kind: 'Image', url: 'https://example.org/images/diagram.png', detail: 'alt ok', scope: 'internal' },
    { kind: 'Image', url: 'https://example.org/images/badge.png', detail: 'missing alt', scope: 'internal' },
    { kind: 'Link', url: 'https://example.org/docs', detail: 'Documentation', scope: 'internal' },
    { kind: 'Link', url: 'https://slint.dev/', detail: 'Slint UI Toolkit', scope: 'external' },
  ],
  diagnostics: [
    { severity: 'pass', code: 'TRANSPORT_HTTPS', message: 'Page served over encrypted HTTPS', detail: 'https://example.org', category: 'Security' },
    { severity: 'pass', code: 'SEC_HSTS', message: 'Strict-Transport-Security header is configured', detail: 'max-age=31536000; includeSubDomains', category: 'Security' },
    { severity: 'pass', code: 'SEC_NOSNIFF', message: 'X-Content-Type-Options header is configured', detail: 'nosniff', category: 'Security' },
    { severity: 'warn', code: 'SEC_CSP', message: 'Missing Content-Security-Policy header', detail: 'Add content-security-policy on the origin response to tighten browser protections.', category: 'Security' },
    { severity: 'warn', code: 'A11Y_IMG_ALT', message: '1 image(s) missing alt text', detail: 'Provide descriptive alt attributes for accessibility and fallback.', category: 'Accessibility' },
    { severity: 'warn', code: 'PERF_BLOCKING_JS', message: '1 render-blocking script(s) in <head>', detail: 'Use defer, async, or type="module" to avoid blocking initial paint.', category: 'Performance' },
    { severity: 'info', code: 'SEC_PERMISSIONS', message: 'Missing Permissions-Policy header', detail: 'Consider restricting unused browser features via permissions-policy.', category: 'Security' },
  ],
  htmlSnippet: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#2563eb" />
    <meta name="color-scheme" content="dark light" />
    <title>Example Reference Document</title>
    <link rel="stylesheet" href="/assets/main.css" />
    <script src="/assets/boot.js"></script>
    <script src="/assets/app.js" defer></script>
  </head>
  <body>
    <div id="__next">
      <main>
        <h1>Example Reference Document</h1>
        <p>Sample offline snapshot demonstrating WeDebug inspection modules.</p>
      </main>
    </div>
    <script id="__NEXT_DATA__" type="application/json">{"props":{"pageProps":{"user":{"role":"guest"},"features":["react-toolkit","redux-toolkit"]}},"buildId":"demo-020"}</script>
  </body>
</html>`,
  reactToolkit: {
    renderingMode: 'SSR / Hydrated',
    detectedFrameworks: [
      { name: 'Next.js', category: 'Meta-Framework', evidence: '__NEXT_DATA__ hydration script' },
      { name: 'React', category: 'UI Framework', evidence: 'Next.js React root' },
      { name: 'Vite', category: 'Build Tool', evidence: 'Bundled ESM module output' },
    ],
    mountRoots: ['#__next'],
    inlineScriptCount: 2,
    inlineScriptBytes: 312,
    moduleScriptCount: 1,
    preloadCount: 2,
  },
  reduxToolkit: {
    detectedMarkers: ['__NEXT_DATA__', '__PRELOADED_STATE__', 'Redux DevTools Hook'],
    sourceLabel: 'script#__NEXT_DATA__',
    totalBytes: 184,
    rawJsonPreview: JSON.stringify(
      {
        props: {
          pageProps: {
            theme: { mode: 'dark', accent: 'cobalt' },
            session: { authenticated: false, locale: 'en-US' },
            catalog: { items: 12, page: 1 },
          },
        },
        buildId: 'demo-020',
      },
      null,
      2,
    ),
    slices: [
      { key: 'props', valueType: 'object', sizeBytes: 158, childCount: 1 },
      { key: 'buildId', valueType: 'string', sizeBytes: 10, childCount: 0 },
    ],
    warnings: [],
  },
  lightroomTools: {
    viewportMeta: 'width=device-width, initial-scale=1.0',
    colorScheme: 'dark light',
    themeColor: '#2563eb',
    extractedColors: ['#0e1116', '#161b22', '#2563eb', '#f4f6f9', '#eef2f7', '#15803d'],
    fontFamilies: ['Plus Jakarta Sans', 'JetBrains Mono'],
    images: [
      { url: 'https://example.org/images/diagram.webp', alt: 'Architecture diagram', hasAlt: true, loading: 'lazy', hasDimensions: true, format: 'WEBP' },
      { url: 'https://example.org/images/badge.png', alt: '', hasAlt: false, loading: 'eager', hasDimensions: false, format: 'PNG' },
    ],
    checks: [
      { group: 'Responsive', severity: 'pass', label: 'Viewport meta configured', detail: 'width=device-width, initial-scale=1.0' },
      { group: 'Media', severity: 'warn', label: '1 sampled image(s) missing alt text', detail: '2 image(s) inspected.' },
      { group: 'Media', severity: 'info', label: '1 image(s) omit explicit width/height', detail: 'Explicit dimensions help prevent layout shifts during image decode.' },
      { group: 'Theme', severity: 'pass', label: 'Color scheme declared (dark light)', detail: 'Theme color: #2563eb' },
      { group: 'SEO', severity: 'pass', label: 'Social preview image (og:image) found', detail: 'Canonical URL is present.' },
    ],
  },
  serverDebug: {
    originServer: 'edge-proxy',
    poweredBy: 'Next.js',
    detectedRuntimes: ['Next.js Server', 'Node.js / Express'],
    edgeProvider: 'Direct / Unknown',
    cacheControl: 'public, max-age=3600',
    etag: '"demo-020-etag"',
    corsAllowOrigin: 'https://example.org',
    corsAllowMethods: 'GET, HEAD, OPTIONS',
    cookieFlags: [
      { name: 'session_pref', httpOnly: true, secure: true, sameSite: 'Lax' },
    ],
    isJsonEndpoint: false,
    jsonPreview: '',
  },
  elementsTree: [
    { tag: 'html', id: '', className: '', attributes: 'lang="en"', textPreview: '', depth: 0 },
    { tag: 'head', id: '', className: '', attributes: '', textPreview: '', depth: 1 },
    { tag: 'meta', id: '', className: '', attributes: 'charset="UTF-8"', textPreview: '', depth: 2 },
    { tag: 'meta', id: '', className: '', attributes: 'name="viewport" content="width=device-width"', textPreview: '', depth: 2 },
    { tag: 'title', id: '', className: '', attributes: '', textPreview: 'Example Reference Document', depth: 2 },
    { tag: 'link', id: '', className: '', attributes: 'rel="stylesheet" href="/assets/main.css"', textPreview: '', depth: 2 },
    { tag: 'body', id: '', className: '', attributes: '', textPreview: '', depth: 1 },
    { tag: 'div', id: '__next', className: '', attributes: '', textPreview: '', depth: 2 },
    { tag: 'main', id: '', className: 'page-shell', attributes: '', textPreview: '', depth: 3 },
    { tag: 'h1', id: '', className: '', attributes: '', textPreview: 'Example Reference Document', depth: 4 },
    { tag: 'p', id: '', className: '', attributes: '', textPreview: 'Sample offline snapshot demonstrating WeDebug inspection modules.', depth: 4 },
    { tag: 'script', id: '__NEXT_DATA__', className: '', attributes: 'type="application/json"', textPreview: '', depth: 2 },
  ],
  networkRequests: [
    { kind: 'Redirect', method: 'GET', url: 'http://example.org', status: '301', type: 'redirect', sizeBytes: null, scope: 'external', note: 'Redirect hop' },
    { kind: 'Document', method: 'GET', url: 'https://example.org/', status: '200', type: 'text/html', sizeBytes: 4820, scope: 'internal', note: 'Primary response' },
    { kind: 'Stylesheet', method: 'GET', url: 'https://example.org/assets/main.css', status: 'discovered', type: 'text/css', sizeBytes: null, scope: 'internal', note: 'all' },
    { kind: 'Script', method: 'GET', url: 'https://example.org/assets/boot.js', status: 'discovered', type: 'javascript', sizeBytes: null, scope: 'internal', note: 'blocking' },
    { kind: 'Script', method: 'GET', url: 'https://example.org/assets/app.js', status: 'discovered', type: 'javascript', sizeBytes: null, scope: 'internal', note: 'defer' },
    { kind: 'Image', method: 'GET', url: 'https://example.org/images/diagram.webp', status: 'discovered', type: 'webp', sizeBytes: null, scope: 'internal', note: 'lazy' },
  ],
  cookies: [
    {
      name: 'session_pref',
      valuePreview: '[redacted, 18 chars]',
      domain: 'example.org',
      path: '/',
      expires: 'Session',
      maxAge: '3600s',
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      issues: [],
    },
  ],
  storage: {
    mode: 'static',
    apisDetected: ['localStorage'],
    referencedKeys: ['wd_theme_pref'],
    hasServiceWorkerHint: false,
    manifestUrl: 'https://example.org/manifest.webmanifest',
    cookieHeaderCount: 1,
  },
  consoleEntries: [
    {
      level: 'info',
      source: 'Static Audit',
      message: 'No mixed content or inline event handler warnings detected in snapshot',
      detail: 'Use WeDebug native Windows app with CDP (port 9222) for live runtime console output.',
    },
  ],
};
