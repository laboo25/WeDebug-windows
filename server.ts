import express, { Request, Response } from 'express';
import dns from 'dns/promises';
import net from 'net';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const APP_VERSION = '0.16.3-beta';
const MAX_REDIRECTS = 5;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 8000;
const NATIVE_ROOT = path.resolve(__dirname, 'wedebug-native');

function isDisallowedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (family === 6) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true;
    }
    if (normalized.startsWith('ff')) return true;
    if (normalized.startsWith('::ffff:')) {
      return isDisallowedIp(normalized.slice('::ffff:'.length));
    }
    return false;
  }
  return true;
}

async function validatePublicUrl(rawInput: string): Promise<URL> {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 2048) {
    throw new Error('Please enter a valid http:// or https:// website URL.');
  }

  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('The URL format could not be parsed.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new Error('URL must contain a host name.');
  }

  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Local, loopback, and internal network addresses are blocked for safety.');
  }

  if (net.isIP(hostname)) {
    if (isDisallowedIp(hostname)) {
      throw new Error('Private or reserved IP addresses are blocked for safety.');
    }
    return parsed;
  }

  let addresses: Array<{ address: string }>;
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve DNS for ${hostname}.`);
  }

  if (!addresses.length) {
    throw new Error(`No network address found for ${hostname}.`);
  }

  for (const addr of addresses) {
    if (isDisallowedIp(addr.address)) {
      throw new Error('Target resolves to a private or restricted network address.');
    }
  }

  return parsed;
}

async function fetchBoundedResponse(initialUrl: string, hardReload = false) {
  let currentUrl = await validatePublicUrl(initialUrl);
  const redirectChain: Array<{ url: string; status: number }> = [];
  const startedAt = Date.now();
  let ttfbMs = 0;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response: globalThis.Response;
    try {
      const requestHeaders: Record<string, string> = {
        'User-Agent': `WeDebug-Simulator/${APP_VERSION}`,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      };
      if (hardReload) {
        requestHeaders['Cache-Control'] = 'no-cache, no-store, max-age=0';
        requestHeaders.Pragma = 'no-cache';
      }
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        cache: hardReload ? 'no-store' : 'default',
        headers: requestHeaders,
      });
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('Request timed out after 8 seconds.');
      }
      throw new Error('Unable to reach the target website from the simulator server.');
    }

    if (hop === 0) {
      ttfbMs = Date.now() - startedAt;
    }

    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timer);
      const location = response.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) {
        return { response, finalUrl: currentUrl, redirectChain, ttfbMs, totalMs: Date.now() - startedAt, bodyText: '' };
      }
      const nextUrl = new URL(location, currentUrl);
      redirectChain.push({ url: currentUrl.toString(), status: response.status });
      currentUrl = await validatePublicUrl(nextUrl.toString());
      continue;
    }

    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    let truncated = false;

    if (reader) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          if (totalBytes + value.byteLength > MAX_RESPONSE_BYTES) {
            const remaining = MAX_RESPONSE_BYTES - totalBytes;
            if (remaining > 0) chunks.push(value.slice(0, remaining));
            totalBytes = MAX_RESPONSE_BYTES;
            truncated = true;
            await reader.cancel();
            break;
          }
          chunks.push(value);
          totalBytes += value.byteLength;
        }
      } finally {
        clearTimeout(timer);
      }
    } else {
      clearTimeout(timer);
    }

    const merged = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    const bodyText = merged.toString('utf-8');
    return {
      response,
      finalUrl: currentUrl,
      redirectChain,
      ttfbMs: ttfbMs || Date.now() - startedAt,
      totalMs: Date.now() - startedAt,
      bodyBytes: totalBytes,
      truncated,
      bodyText,
    };
  }

  throw new Error('Too many redirects.');
}

function classifyHeader(name: string): string {
  const lower = name.toLowerCase();
  if (
    [
      'content-security-policy',
      'strict-transport-security',
      'x-content-type-options',
      'x-frame-options',
      'referrer-policy',
      'permissions-policy',
      'cross-origin-opener-policy',
      'cross-origin-resource-policy',
    ].includes(lower)
  ) {
    return 'Security';
  }
  if (lower.includes('cache') || lower === 'etag' || lower === 'expires' || lower === 'age' || lower === 'vary') {
    return 'Caching';
  }
  if (lower.startsWith('content-')) return 'Payload';
  if (lower.startsWith('access-control-')) return 'CORS';
  return 'General';
}

function resolveHref(base: URL, raw: string): string {
  try {
    return new URL(raw, base).toString();
  } catch {
    return raw;
  }
}

function getSetCookies(headers: Headers): string[] {
  const anyHeaders = headers as unknown as { getSetCookie?: () => string[] };
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function parseCookieFlags(rawCookies: string[]) {
  return rawCookies.slice(0, 20).map((raw) => {
    const parts = raw.split(';').map((p) => p.trim());
    const namePart = parts[0] || '';
    const eqIdx = namePart.indexOf('=');
    const name = eqIdx > 0 ? namePart.slice(0, eqIdx).trim() : '(unnamed)';
    const lowerFlags = parts.slice(1).map((p) => p.toLowerCase());
    const sameSitePart = parts.slice(1).find((p) => p.toLowerCase().startsWith('samesite='));
    return {
      name,
      httpOnly: lowerFlags.includes('httponly'),
      secure: lowerFlags.includes('secure'),
      sameSite: sameSitePart ? sameSitePart.split('=')[1] || 'Unspecified' : 'Unspecified',
    };
  });
}

function extractImageFormat(url: string): string {
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  const ext = clean.split('.').pop() || '';
  if (['avif', 'webp', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'ico'].includes(ext)) {
    return ext.toUpperCase();
  }
  if (url.startsWith('data:image/')) {
    return url.slice('data:image/'.length).split(';')[0].toUpperCase();
  }
  return 'Unknown';
}

function analyzeReactToolkit($: cheerio.CheerioAPI, html: string) {
  const frameworks: Array<{ name: string; category: string; evidence: string }> = [];
  const pushIf = (cond: boolean, name: string, category: string, evidence: string) => {
    if (cond) frameworks.push({ name, category, evidence });
  };

  pushIf(
    html.includes('__NEXT_DATA__') || html.includes('/_next/static'),
    'Next.js',
    'Meta-Framework',
    html.includes('__NEXT_DATA__') ? '__NEXT_DATA__ hydration script' : '/_next/static bundle path',
  );
  pushIf(
    html.includes('__react') || html.includes('data-reactroot') || html.includes('react-dom') || html.includes('__NEXT_DATA__') || html.includes('data-react-helmet'),
    'React',
    'UI Framework',
    html.includes('data-reactroot') ? 'data-reactroot attribute' : html.includes('__NEXT_DATA__') ? 'Next.js React root' : 'React runtime marker',
  );
  pushIf(
    html.includes('__remixContext') || html.includes('__reactRouter'),
    'Remix / React Router',
    'Router',
    'Hydration context marker',
  );
  pushIf(html.includes('@vite/client') || /\/assets\/index-[\w-]+\.js/.test(html), 'Vite', 'Build Tool', 'Vite module/bundle pattern');
  pushIf(html.includes('__NUXT__') || html.includes('id="__nuxt"'), 'Nuxt', 'Meta-Framework', '__NUXT__ root/state');
  pushIf(/data-v-[0-9a-f]{6,}/i.test(html) || html.includes('id="__nuxt"'), 'Vue', 'UI Framework', 'Scoped data-v-* or Nuxt marker');
  pushIf(html.includes('__sveltekit') || html.includes('data-svelte'), 'Svelte / SvelteKit', 'Meta-Framework', 'SvelteKit marker');
  pushIf(html.includes('ng-version') || html.includes('<app-root'), 'Angular', 'UI Framework', 'ng-version / app-root');
  pushIf(html.includes('astro-island') || html.includes('data-astro-'), 'Astro', 'Meta-Framework', 'Astro island attribute');
  pushIf(html.includes('gatsby-focus-wrapper'), 'Gatsby', 'Meta-Framework', '#gatsby-focus-wrapper root');

  const rootCandidates = ['root', 'app', '__next', '__nuxt', 'gatsby-focus-wrapper', 'svelte'];
  const mountRoots = rootCandidates.filter((id) => $(`#${id}`).length > 0).map((id) => `#${id}`);

  let inlineScriptCount = 0;
  let inlineScriptBytes = 0;
  let moduleScriptCount = 0;
  $('script').each((_, el) => {
    if ($(el).attr('type') === 'module') moduleScriptCount++;
    if (!$(el).attr('src')) {
      inlineScriptCount++;
      inlineScriptBytes += Buffer.byteLength($(el).text() || '', 'utf-8');
    }
  });

  const preloadCount = $('link[rel="preload"], link[rel="modulepreload"]').length;
  const renderingMode =
    html.includes('__NEXT_DATA__') || html.includes('__NUXT__') || html.includes('__remixContext')
      ? 'SSR / Hydrated'
      : mountRoots.length > 0
        ? 'CSR / SPA Shell'
        : 'Static / Server HTML';

  return {
    renderingMode,
    detectedFrameworks: frameworks,
    mountRoots,
    inlineScriptCount,
    inlineScriptBytes,
    moduleScriptCount,
    preloadCount,
  };
}

function analyzeReduxToolkit($: cheerio.CheerioAPI, html: string) {
  const markers: string[] = [];
  const check = (label: string, cond: boolean) => {
    if (cond) markers.push(label);
  };
  const lower = html.toLowerCase();
  check('__REDUX_STATE__', html.includes('__REDUX_STATE__'));
  check('__PRELOADED_STATE__', html.includes('__PRELOADED_STATE__'));
  check('__INITIAL_STATE__', html.includes('__INITIAL_STATE__'));
  check('__NEXT_DATA__', html.includes('__NEXT_DATA__'));
  check('__NUXT__', html.includes('__NUXT__'));
  check('__APOLLO_STATE__', html.includes('__APOLLO_STATE__'));
  check('Redux DevTools Hook', html.includes('__REDUX_DEVTOOLS_EXTENSION__'));
  check('Zustand Reference', lower.includes('zustand'));
  check('Pinia Reference', lower.includes('pinia'));
  check('TanStack / React Query', lower.includes('__react_query') || lower.includes('tanstack'));

  let sourceLabel = 'None detected';
  let parsedState: Record<string, unknown> | null = null;
  let totalBytes = 0;
  let rawJsonPreview = '';
  const warnings: string[] = [];

  const nextDataRaw = $('script#__NEXT_DATA__').first().text().trim();
  if (nextDataRaw && nextDataRaw.length <= 250000) {
    try {
      const json = JSON.parse(nextDataRaw) as Record<string, unknown>;
      parsedState = json;
      sourceLabel = 'script#__NEXT_DATA__';
      totalBytes = Buffer.byteLength(nextDataRaw, 'utf-8');
      rawJsonPreview = JSON.stringify(json, null, 2).slice(0, 6000);
    } catch {
      warnings.push('Found __NEXT_DATA__ script tag but failed to parse JSON safely.');
    }
  } else {
    const jsonScripts = $('script[type="application/json"], script[type="application/ld+json"]');
    jsonScripts.each((_, el) => {
      if (parsedState) return;
      const text = $(el).text().trim();
      if (!text || text.length > 150000) return;
      try {
        const json = JSON.parse(text) as unknown;
        if (json && typeof json === 'object' && !Array.isArray(json)) {
          parsedState = json as Record<string, unknown>;
          sourceLabel = $(el).attr('id') ? `script#${$(el).attr('id')}` : `script[type="${$(el).attr('type')}"]`;
          totalBytes = Buffer.byteLength(text, 'utf-8');
          rawJsonPreview = JSON.stringify(json, null, 2).slice(0, 6000);
        }
      } catch {
        // Ignore non-JSON script blocks
      }
    });
  }

  const slices: Array<{ key: string; valueType: string; sizeBytes: number; childCount: number }> = [];
  if (parsedState) {
    for (const [key, value] of Object.entries(parsedState).slice(0, 40)) {
      const serialized = JSON.stringify(value) ?? '';
      const sizeBytes = Buffer.byteLength(serialized, 'utf-8');
      const valueType = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
      const childCount = Array.isArray(value)
        ? value.length
        : value && typeof value === 'object'
          ? Object.keys(value).length
          : 0;
      slices.push({ key, valueType, sizeBytes, childCount });
      if (sizeBytes > 32 * 1024) {
        warnings.push(`Slice "${key}" exceeds 32 KB (${(sizeBytes / 1024).toFixed(1)} KB); consider trimming initial SSR payload.`);
      }
    }
    slices.sort((a, b) => b.sizeBytes - a.sizeBytes);
    if (totalBytes > 128 * 1024) {
      warnings.push(`Serialized state payload is ${(totalBytes / 1024).toFixed(1)} KB (> 128 KB recommended budget).`);
    }
  }

  return {
    detectedMarkers: markers,
    sourceLabel,
    rawJsonPreview,
    totalBytes,
    slices,
    warnings,
  };
}

function analyzeLightroomTools($: cheerio.CheerioAPI, finalUrl: URL, html: string) {
  const viewportMeta = $('meta[name="viewport"]').attr('content')?.trim() || '';
  const colorScheme = $('meta[name="color-scheme"]').attr('content')?.trim() || '';
  const themeColor = $('meta[name="theme-color"]').attr('content')?.trim() || '';

  const colorMatches = new Set<string>();
  $('style').each((_, el) => {
    const css = $(el).text() || '';
    const hexes = css.match(/#[0-9a-fA-F]{6}\b/g) || [];
    for (const hex of hexes.slice(0, 40)) {
      colorMatches.add(hex.toLowerCase());
    }
  });
  if (/^#[0-9a-fA-F]{6}$/.test(themeColor)) {
    colorMatches.add(themeColor.toLowerCase());
  }

  const fontSet = new Set<string>();
  $('style').each((_, el) => {
    const css = $(el).text() || '';
    const regex = /font-family\s*:\s*([^;}{]+)/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(css)) !== null) {
      const first = m[1].split(',')[0]?.replace(/['"]/g, '').trim();
      if (first && first.length < 48) fontSet.add(first);
    }
  });
  $('link[href*="fonts.googleapis.com"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const famMatches = href.match(/family=([^:&]+)/g) || [];
    for (const fm of famMatches) {
      const name = decodeURIComponent(fm.slice('family='.length)).replace(/\+/g, ' ');
      if (name) fontSet.add(name);
    }
  });

  const images: Array<{ url: string; alt: string; hasAlt: boolean; loading: string; hasDimensions: boolean; format: string }> = [];
  $('img').slice(0, 40).each((_, el) => {
    const src = $(el).attr('src') || $(el).attr('data-src') || '';
    const resolved = src ? resolveHref(finalUrl, src) : '(inline/empty)';
    const alt = ($(el).attr('alt') || '').trim();
    const loading = ($(el).attr('loading') || 'eager').trim();
    const hasDimensions = Boolean($(el).attr('width') && $(el).attr('height'));
    images.push({
      url: resolved,
      alt,
      hasAlt: alt.length > 0,
      loading,
      hasDimensions,
      format: extractImageFormat(resolved),
    });
  });

  const missingAlt = images.filter((i) => !i.hasAlt).length;
  const missingDims = images.filter((i) => !i.hasDimensions).length;
  const hasOgImage = Boolean($('meta[property="og:image"]').attr('content'));
  const hasFavicon = $('link[rel*="icon"]').length > 0;
  const hasCanonical = $('link[rel="canonical"]').length > 0;

  const checks = [
    {
      group: 'Responsive',
      severity: viewportMeta ? 'pass' : 'error',
      label: viewportMeta ? 'Viewport meta configured' : 'Missing responsive viewport meta',
      detail: viewportMeta || 'Add <meta name="viewport" content="width=device-width, initial-scale=1.0">.',
    },
    {
      group: 'Media',
      severity: images.length === 0 || missingAlt === 0 ? 'pass' : 'warn',
      label: missingAlt === 0 ? 'All sampled images declare alt text' : `${missingAlt} sampled image(s) missing alt text`,
      detail: `${images.length} image(s) inspected.`,
    },
    {
      group: 'Media',
      severity: missingDims === 0 ? 'pass' : 'info',
      label: missingDims === 0 ? 'Images declare width & height attributes' : `${missingDims} image(s) omit explicit width/height`,
      detail: 'Explicit dimensions help prevent layout shifts during image decode.',
    },
    {
      group: 'Theme',
      severity: colorScheme ? 'pass' : 'info',
      label: colorScheme ? `Color scheme declared (${colorScheme})` : 'No color-scheme meta tag declared',
      detail: themeColor ? `Theme color: ${themeColor}` : 'Consider declaring light/dark color-scheme support.',
    },
    {
      group: 'SEO',
      severity: hasOgImage ? 'pass' : 'info',
      label: hasOgImage ? 'Social preview image (og:image) found' : 'No og:image meta tag found',
      detail: hasCanonical ? 'Canonical URL is present.' : 'No canonical link declared.',
    },
    {
      group: 'Accessibility',
      severity: hasFavicon ? 'pass' : 'info',
      label: hasFavicon ? 'Favicon link declared' : 'No favicon link found in HTML',
      detail: html.includes('aria-label') ? 'ARIA label attributes detected.' : 'Verify interactive controls expose accessible labels.',
    },
  ];

  return {
    viewportMeta,
    colorScheme,
    themeColor,
    extractedColors: Array.from(colorMatches).slice(0, 14),
    fontFamilies: Array.from(fontSet).slice(0, 10),
    images,
    checks,
  };
}

function analyzeServerDebug(headerMap: Map<string, string>, rawCookies: string[], contentType: string, bodyText: string) {
  const originServer = headerMap.get('server') || 'Not advertised';
  const poweredBy = headerMap.get('x-powered-by') || 'Not advertised';
  const via = headerMap.get('via') || '';
  const cfRay = headerMap.get('cf-ray');
  const vercelId = headerMap.get('x-vercel-id');
  const netlifyId = headerMap.get('x-nf-request-id');

  const runtimes: string[] = [];
  const lowerServer = originServer.toLowerCase();
  const lowerPowered = poweredBy.toLowerCase();
  const pushRuntime = (cond: boolean, name: string) => {
    if (cond && !runtimes.includes(name)) runtimes.push(name);
  };

  pushRuntime(lowerPowered.includes('express'), 'Node.js / Express');
  pushRuntime(lowerPowered.includes('next.js') || headerMap.has('x-nextjs-cache'), 'Next.js Server');
  pushRuntime(lowerPowered.includes('php') || lowerServer.includes('php'), 'PHP Runtime');
  pushRuntime(lowerPowered.includes('asp.net') || headerMap.has('x-aspnet-version'), 'ASP.NET');
  pushRuntime(lowerServer.includes('nginx'), 'Nginx');
  pushRuntime(lowerServer.includes('apache'), 'Apache HTTP');
  pushRuntime(lowerServer.includes('caddy'), 'Caddy');
  pushRuntime(lowerServer.includes('gunicorn') || lowerServer.includes('uvicorn'), 'Python ASGI/WSGI');
  pushRuntime(headerMap.has('x-runtime'), 'Ruby / Rack');
  pushRuntime(lowerServer.includes('cloudflare') || Boolean(cfRay), 'Cloudflare Edge');
  pushRuntime(Boolean(vercelId), 'Vercel Edge Network');
  pushRuntime(Boolean(netlifyId), 'Netlify Edge');

  let edgeProvider = 'Direct / Unknown';
  if (cfRay) edgeProvider = `Cloudflare (${cfRay})`;
  else if (vercelId) edgeProvider = `Vercel (${vercelId})`;
  else if (netlifyId) edgeProvider = `Netlify (${netlifyId})`;
  else if (via) edgeProvider = via;

  const isJsonEndpoint = contentType.includes('application/json') || contentType.includes('+json');
  let jsonPreview = '';
  if (isJsonEndpoint && bodyText.trim()) {
    try {
      jsonPreview = JSON.stringify(JSON.parse(bodyText), null, 2).slice(0, 8000);
    } catch {
      jsonPreview = bodyText.slice(0, 4000);
    }
  }

  return {
    originServer,
    poweredBy,
    detectedRuntimes: runtimes,
    edgeProvider,
    cacheControl: headerMap.get('cache-control') || 'Not set',
    etag: headerMap.get('etag') || 'Not set',
    corsAllowOrigin: headerMap.get('access-control-allow-origin') || 'Not set',
    corsAllowMethods: headerMap.get('access-control-allow-methods') || 'Not set',
    cookieFlags: parseCookieFlags(rawCookies),
    isJsonEndpoint,
    jsonPreview,
  };
}

function analyzeElementsTree($: cheerio.CheerioAPI, isHtml: boolean) {
  if (!isHtml) return [];
  const results: Array<{
    tag: string;
    id: string;
    className: string;
    attributes: string;
    textPreview: string;
    depth: number;
  }> = [];

  const maxNodes = 220;
  const skipTags = new Set(['script', 'style', 'svg', 'path']);

  const walk = (el: unknown, depth: number) => {
    if (results.length >= maxNodes || depth > 8) return;
    const node = $(el as Parameters<typeof $>[0]);
    const raw = node.get(0);
    if (!raw || raw.type !== 'tag') return;
    const tag = raw.name.toLowerCase();
    const id = node.attr('id')?.trim() || '';
    const className = (node.attr('class') || '').trim().split(/\s+/).slice(0, 3).join('.');
    const attrPairs: string[] = [];
    const attribs = raw.attribs || {};
    for (const [k, v] of Object.entries(attribs)) {
      if (k === 'id' || k === 'class') continue;
      if (attrPairs.length >= 3) break;
      const trimmedVal = String(v).slice(0, 48);
      attrPairs.push(trimmedVal ? `${k}="${trimmedVal}"` : k);
    }

    let textPreview = '';
    if (!skipTags.has(tag)) {
      const ownText = node
        .contents()
        .filter((_, c) => c.type === 'text')
        .text()
        .replace(/\s+/g, ' ')
        .trim();
      if (ownText) textPreview = ownText.slice(0, 64);
    }

    results.push({
      tag,
      id,
      className,
      attributes: attrPairs.join(' '),
      textPreview,
      depth,
    });

    if (skipTags.has(tag)) return;
    node.children().each((_, child) => walk(child, depth + 1));
  };

  const root = $('html').first();
  if (root.length) {
    walk(root.get(0), 0);
  }
  return results;
}

function analyzeCookiesDetail(rawCookies: string[], finalUrl: URL) {
  return rawCookies.slice(0, 40).map((cookie) => {
    const parts = cookie.split(';').map((p) => p.trim());
    const [namePart = ''] = parts;
    const eqIdx = namePart.indexOf('=');
    const name = (eqIdx >= 0 ? namePart.slice(0, eqIdx) : namePart).trim() || '(unnamed)';
    const rawVal = eqIdx >= 0 ? namePart.slice(eqIdx + 1) : '';

    let domain = finalUrl.hostname;
    let pathVal = '/';
    let expires = 'Session';
    let maxAge = '';
    let httpOnly = false;
    let secure = false;
    let sameSite = 'Not set';

    for (const attr of parts.slice(1)) {
      const lower = attr.toLowerCase();
      if (lower === 'httponly') httpOnly = true;
      else if (lower === 'secure') secure = true;
      else if (lower.startsWith('samesite=')) sameSite = attr.slice(9).trim();
      else if (lower.startsWith('domain=')) domain = attr.slice(7).trim();
      else if (lower.startsWith('path=')) pathVal = attr.slice(5).trim();
      else if (lower.startsWith('expires=')) expires = attr.slice(8).trim();
      else if (lower.startsWith('max-age=')) maxAge = `${attr.slice(8).trim()}s`;
    }

    const issues: string[] = [];
    if (finalUrl.protocol === 'https:' && !secure) issues.push('Missing Secure flag');
    if (!httpOnly) issues.push('Accessible via JS (no HttpOnly)');
    if (sameSite === 'Not set') issues.push('SameSite attribute omitted');
    else if (sameSite.toLowerCase() === 'none' && !secure) issues.push('SameSite=None requires Secure');

    return {
      name,
      valuePreview: rawVal ? `[redacted, ${rawVal.length} chars]` : '[empty]',
      domain,
      path: pathVal,
      expires,
      maxAge,
      httpOnly,
      secure,
      sameSite,
      issues,
    };
  });
}

function analyzeStorageAudit($: cheerio.CheerioAPI, finalUrl: URL, html: string, rawCookieCount: number) {
  const inlineCode = $('script:not([src])')
    .map((_, el) => $(el).text())
    .get()
    .join('\n');

  const apisDetected: string[] = [];
  const checkApi = (pattern: RegExp, label: string) => {
    if (pattern.test(inlineCode) && !apisDetected.includes(label)) apisDetected.push(label);
  };
  checkApi(/\blocalStorage\b/, 'localStorage');
  checkApi(/\bsessionStorage\b/, 'sessionStorage');
  checkApi(/\bindexedDB\b/, 'IndexedDB');
  checkApi(/\bwindow\.caches\b|\bcaches\.open\b/, 'Cache Storage');
  checkApi(/\bdocument\.cookie\b/, 'document.cookie');

  const keySet = new Set<string>();
  const keyRegex = /(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*['"`]([^'"`]{1,64})['"`]/g;
  let match: RegExpExecArray | null;
  while ((match = keyRegex.exec(inlineCode)) !== null) {
    keySet.add(match[1]);
    if (keySet.size >= 24) break;
  }

  const manifestHref = $('link[rel="manifest"]').attr('href')?.trim() || '';
  const manifestUrl = manifestHref ? resolveHref(finalUrl, manifestHref) : '';
  const hasServiceWorkerHint = /serviceWorker\.register\b/.test(inlineCode);

  return {
    mode: 'static' as const,
    apisDetected,
    referencedKeys: Array.from(keySet),
    hasServiceWorkerHint,
    manifestUrl,
    cookieHeaderCount: rawCookieCount,
  };
}

function analyzeNetworkRequests(
  $: cheerio.CheerioAPI,
  redirectChain: Array<{ url: string; status: number }>,
  finalUrl: URL,
  statusCode: number,
  contentType: string,
  transferBytes: number,
  isHtml: boolean,
) {
  const entries: Array<{
    kind: 'Document' | 'Redirect' | 'Script' | 'Stylesheet' | 'Image' | 'Preload' | 'Font';
    method: string;
    url: string;
    status: string;
    type: string;
    sizeBytes: number | null;
    scope: 'internal' | 'external';
    note: string;
  }> = [];

  for (const hop of redirectChain) {
    entries.push({
      kind: 'Redirect',
      method: 'GET',
      url: hop.url,
      status: String(hop.status),
      type: 'redirect',
      sizeBytes: null,
      scope: hop.url.startsWith(finalUrl.origin) ? 'internal' : 'external',
      note: 'Redirect hop',
    });
  }

  entries.push({
    kind: 'Document',
    method: 'GET',
    url: finalUrl.toString(),
    status: String(statusCode),
    type: contentType.split(';')[0]?.trim() || 'document',
    sizeBytes: transferBytes,
    scope: 'internal',
    note: 'Primary response',
  });

  if (!isHtml) return entries;

  const seen = new Set<string>([finalUrl.toString()]);
  const addResource = (
    kind: 'Script' | 'Stylesheet' | 'Image' | 'Preload' | 'Font',
    rawHref: string | undefined,
    type: string,
    note: string,
  ) => {
    if (!rawHref || entries.length >= 100) return;
    if (rawHref.startsWith('data:') || rawHref.startsWith('blob:')) return;
    const resolved = resolveHref(finalUrl, rawHref);
    if (seen.has(resolved)) return;
    seen.add(resolved);
    entries.push({
      kind,
      method: 'GET',
      url: resolved,
      status: 'discovered',
      type,
      sizeBytes: null,
      scope: resolved.startsWith(finalUrl.origin) ? 'internal' : 'external',
      note,
    });
  };

  $('link[rel="preload"], link[rel="modulepreload"]').each((_, el) => {
    const asAttr = $(el).attr('as') || 'resource';
    addResource(asAttr === 'font' ? 'Font' : 'Preload', $(el).attr('href'), asAttr, `preload (${asAttr})`);
  });
  $('link[rel="stylesheet"]').each((_, el) => {
    addResource('Stylesheet', $(el).attr('href'), 'text/css', $(el).attr('media') || 'all');
  });
  $('script[src]').each((_, el) => {
    const mode = $(el).attr('type') === 'module'
      ? 'module'
      : $(el).attr('defer') !== undefined
        ? 'defer'
        : $(el).attr('async') !== undefined
          ? 'async'
          : 'blocking';
    addResource('Script', $(el).attr('src'), 'javascript', mode);
  });
  $('img[src]').slice(0, 40).each((_, el) => {
    const src = $(el).attr('src') || '';
    addResource('Image', src, extractImageFormat(src).toLowerCase(), $(el).attr('loading') || 'eager');
  });

  return entries;
}

function analyzeConsoleSignals($: cheerio.CheerioAPI, finalUrl: URL, isHtml: boolean) {
  const entries: Array<{ level: 'error' | 'warn' | 'info' | 'log'; source: string; message: string; detail: string }> = [];
  if (!isHtml) return entries;

  if (finalUrl.protocol === 'https:') {
    const mixedAssets: string[] = [];
    $('script[src^="http://"], link[href^="http://"], img[src^="http://"]').each((_, el) => {
      const target = $(el).attr('src') || $(el).attr('href') || '';
      if (target) mixedAssets.push(target);
    });
    for (const target of mixedAssets.slice(0, 10)) {
      entries.push({
        level: 'error',
        source: 'Mixed Content',
        message: 'Insecure http:// subresource referenced on HTTPS page',
        detail: target,
      });
    }
  }

  let inlineHandlerCount = 0;
  $('*').each((_, el) => {
    if (el.type !== 'tag') return;
    for (const attr of Object.keys(el.attribs || {})) {
      if (/^on[a-z]+$/i.test(attr)) inlineHandlerCount += 1;
    }
  });
  if (inlineHandlerCount > 0) {
    entries.push({
      level: 'warn',
      source: 'CSP / DOM',
      message: `${inlineHandlerCount} inline event handler attribute(s) detected (on*=)`,
      detail: 'Inline handlers are blocked under strict Content-Security-Policy.',
    });
  }

  let missingSriCount = 0;
  $('script[src^="http"]').each((_, el) => {
    const src = $(el).attr('src') || '';
    if (!src.startsWith(finalUrl.origin) && !$(el).attr('integrity')) {
      missingSriCount += 1;
    }
  });
  if (missingSriCount > 0) {
    entries.push({
      level: 'info',
      source: 'Integrity',
      message: `${missingSriCount} external script(s) loaded without SRI integrity hash`,
      detail: 'Add integrity="sha384-..." where supported for third-party scripts.',
    });
  }

  const inlineScripts = $('script:not([src])')
    .map((_, el) => $(el).text())
    .get()
    .join('\n');

  if (/\beval\s*\(|new\s+Function\s*\(/.test(inlineScripts)) {
    entries.push({
      level: 'warn',
      source: 'Runtime Safety',
      message: 'Dynamic code execution (eval / new Function) found in inline script',
      detail: 'Avoid eval() for security and strict CSP compliance.',
    });
  }

  const consoleMatches = inlineScripts.match(/console\.(error|warn|info|log)\s*\(/g) || [];
  if (consoleMatches.length > 0) {
    entries.push({
      level: 'log',
      source: 'Inline Script',
      message: `${consoleMatches.length} console.* call(s) found in inline script source`,
      detail: 'Attach WeDebug native app via CDP (port 9222) to capture live runtime output.',
    });
  }

  return entries;
}

async function listNativeFiles(dir: string, relativeBase = ''): Promise<Array<{ path: string; size: number }>> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const results: Array<{ path: string; size: number }> = [];

  for (const entry of entries) {
    if (entry.name === 'target' || entry.name === '.git' || entry.name.startsWith('.')) continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = relativeBase ? `${relativeBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...(await listNativeFiles(fullPath, relPath)));
    } else if (entry.isFile()) {
      const stat = await fs.stat(fullPath);
      results.push({ path: relPath, size: stat.size });
    }
  }
  return results.sort((a, b) => a.path.localeCompare(b.path));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Live website inspection endpoint matching wedebug-native/src/app/inspector.rs
  app.post('/api/inspect', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const hardReload = Boolean(req.body?.hardReload);
    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'Please enter a website URL to inspect.' });
      return;
    }

    try {
      const fetchResult = await fetchBoundedResponse(rawUrl, hardReload);
      const { response, finalUrl, redirectChain, ttfbMs, totalMs, bodyText } = fetchResult;
      const bodyBytes = fetchResult.bodyBytes ?? Buffer.byteLength(bodyText, 'utf-8');
      const truncated = fetchResult.truncated ?? false;

      const headers: Array<{ key: string; value: string; note: string }> = [];
      const headerMap = new Map<string, string>();
      response.headers.forEach((value, key) => {
        headers.push({ key, value, note: classifyHeader(key) });
        headerMap.set(key.toLowerCase(), value);
      });
      headers.sort((a, b) => a.key.localeCompare(b.key));

      const contentType = headerMap.get('content-type') || 'unknown';
      const contentEncoding = headerMap.get('content-encoding') || 'none';
      const isHtml = contentType.includes('text/html') || contentType.includes('application/xhtml') || bodyText.trimStart().startsWith('<');

      const $ = isHtml ? cheerio.load(bodyText) : cheerio.load('');
      const pageTitle = isHtml ? ($('title').first().text().trim() || finalUrl.hostname) : finalUrl.hostname;
      const metaDescription = isHtml ? ($('meta[name="description"]').attr('content')?.trim() || '') : '';
      const lang = isHtml ? ($('html').attr('lang')?.trim() || '') : '';
      const allElements = isHtml ? $('*').length : 0;

      const tagCountsMap = new Map<string, number>();
      if (isHtml) {
        $('*').each((_, el) => {
          const name = (el as { name?: string }).name;
          if (!name) return;
          tagCountsMap.set(name, (tagCountsMap.get(name) || 0) + 1);
        });
      }
      const tagBreakdown = Array.from(tagCountsMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 18)
        .map(([tag, count]) => ({ tag, count }));

      const metaTags: Array<{ key: string; value: string; note: string }> = [];
      const headings: Array<{ level: string; text: string }> = [];
      const assets: Array<{ kind: 'Script' | 'Stylesheet' | 'Image' | 'Link'; url: string; detail: string; scope: string }> = [];
      let blockingScripts = 0;
      let missingAltCount = 0;

      if (isHtml) {
        $('meta').each((_, el) => {
          const key = $(el).attr('name') || $(el).attr('property') || $(el).attr('http-equiv') || ($(el).attr('charset') ? 'charset' : '');
          const value = $(el).attr('content') || $(el).attr('charset') || '';
          if (key) {
            metaTags.push({ key, value: value.slice(0, 280), note: key.startsWith('og:') ? 'OpenGraph' : key.startsWith('twitter:') ? 'Twitter' : 'Meta' });
          }
        });

        $('h1, h2, h3, h4, h5, h6').slice(0, 40).each((_, el) => {
          const level = ((el as { name?: string }).name || 'h1').toUpperCase();
          const text = $(el).text().replace(/\s+/g, ' ').trim();
          if (text) headings.push({ level, text: text.slice(0, 200) });
        });

        $('script[src]').each((_, el) => {
          const src = $(el).attr('src');
          if (!src) return;
          const isDefer = $(el).attr('defer') !== undefined;
          const isAsync = $(el).attr('async') !== undefined;
          const isModule = $(el).attr('type') === 'module';
          const inHead = $(el).closest('head').length > 0;
          if (inHead && !isDefer && !isAsync && !isModule) blockingScripts++;
          const resolved = resolveHref(finalUrl, src);
          assets.push({
            kind: 'Script',
            url: resolved,
            detail: isModule ? 'module' : isDefer ? 'defer' : isAsync ? 'async' : 'blocking',
            scope: resolved.startsWith(finalUrl.origin) ? 'internal' : 'external',
          });
        });

        $('link[rel~="stylesheet"][href]').each((_, el) => {
          const href = $(el).attr('href');
          if (!href) return;
          const resolved = resolveHref(finalUrl, href);
          assets.push({
            kind: 'Stylesheet',
            url: resolved,
            detail: $(el).attr('media') || 'all',
            scope: resolved.startsWith(finalUrl.origin) ? 'internal' : 'external',
          });
        });

        $('img').each((_, el) => {
          const src = $(el).attr('src') || $(el).attr('data-src') || '';
          const alt = $(el).attr('alt');
          const hasAlt = typeof alt === 'string' && alt.trim().length > 0;
          if (!hasAlt) missingAltCount++;
          if (src) {
            const resolved = resolveHref(finalUrl, src);
            assets.push({
              kind: 'Image',
              url: resolved,
              detail: hasAlt ? 'alt ok' : 'missing alt',
              scope: resolved.startsWith(finalUrl.origin) ? 'internal' : 'external',
            });
          }
        });

        $('a[href]').slice(0, 80).each((_, el) => {
          const href = $(el).attr('href');
          if (!href || href.startsWith('#') || href.toLowerCase().startsWith('javascript:')) return;
          const resolved = resolveHref(finalUrl, href);
          const text = $(el).text().replace(/\s+/g, ' ').trim().slice(0, 60) || '(no label)';
          assets.push({
            kind: 'Link',
            url: resolved,
            detail: text,
            scope: resolved.startsWith(finalUrl.origin) ? 'internal' : 'external',
          });
        });
      }

      const diagnostics: Array<{ severity: 'error' | 'warn' | 'info' | 'pass'; code: string; message: string; detail: string; category: string }> = [];

      if (finalUrl.protocol === 'https:') {
        diagnostics.push({ severity: 'pass', code: 'TRANSPORT_HTTPS', message: 'Page served over encrypted HTTPS', detail: finalUrl.origin, category: 'Security' });
      } else {
        diagnostics.push({ severity: 'error', code: 'TRANSPORT_HTTP', message: 'Page uses unencrypted HTTP', detail: 'Enable TLS/HTTPS to protect users in transit.', category: 'Security' });
      }

      const securityHeaders: Array<[string, 'warn' | 'info', string, string]> = [
        ['content-security-policy', 'warn', 'SEC_CSP', 'Content-Security-Policy header'],
        ['strict-transport-security', 'warn', 'SEC_HSTS', 'Strict-Transport-Security header'],
        ['x-content-type-options', 'info', 'SEC_NOSNIFF', 'X-Content-Type-Options header'],
        ['x-frame-options', 'info', 'SEC_FRAME', 'X-Frame-Options header'],
        ['referrer-policy', 'info', 'SEC_REFERRER', 'Referrer-Policy header'],
        ['permissions-policy', 'info', 'SEC_PERMISSIONS', 'Permissions-Policy header'],
      ];

      for (const [headerKey, missingSeverity, code, label] of securityHeaders) {
        if (headerMap.has(headerKey)) {
          diagnostics.push({ severity: 'pass', code, message: `${label} is configured`, detail: headerMap.get(headerKey)!.slice(0, 140), category: 'Security' });
        } else {
          diagnostics.push({ severity: missingSeverity, code, message: `Missing ${label}`, detail: `Add ${headerKey} on the origin response to tighten browser protections.`, category: 'Security' });
        }
      }

      if (isHtml) {
        if (missingAltCount > 0) {
          diagnostics.push({ severity: 'warn', code: 'A11Y_IMG_ALT', message: `${missingAltCount} image(s) missing alt text`, detail: 'Provide descriptive alt attributes for accessibility and fallback.', category: 'Accessibility' });
        }
        const h1Count = $('h1').length;
        if (h1Count === 0) {
          diagnostics.push({ severity: 'warn', code: 'SEO_H1_MISSING', message: 'No primary H1 heading detected', detail: 'Include one H1 heading describing the document topic.', category: 'SEO' });
        } else if (h1Count > 1) {
          diagnostics.push({ severity: 'info', code: 'SEO_H1_MULTIPLE', message: `${h1Count} H1 headings detected`, detail: 'Check document outline to ensure clear heading hierarchy.', category: 'SEO' });
        }
        if (!metaDescription) {
          diagnostics.push({ severity: 'info', code: 'SEO_META_DESC', message: 'No meta description declared', detail: 'Add <meta name="description" content="..."> for search previews.', category: 'SEO' });
        }
        if (!lang) {
          diagnostics.push({ severity: 'warn', code: 'A11Y_HTML_LANG', message: 'Missing lang attribute on <html>', detail: 'Declare document language (e.g., lang="en") for assistive tech.', category: 'Accessibility' });
        }
        if (blockingScripts > 0) {
          diagnostics.push({ severity: 'warn', code: 'PERF_BLOCKING_JS', message: `${blockingScripts} render-blocking script(s) in <head>`, detail: 'Use defer, async, or type="module" to avoid blocking initial paint.', category: 'Performance' });
        }
      }

      const issueCount = diagnostics.filter((d) => d.severity === 'error' || d.severity === 'warn').length;
      const htmlSnippet = bodyText.split('\n').slice(0, 120).join('\n');
      const rawCookies = getSetCookies(response.headers);

      const xfo = (headerMap.get('x-frame-options') || '').trim();
      const cspHeader = (headerMap.get('content-security-policy') || '').trim();
      const frameAncestorsMatch = cspHeader.match(/frame-ancestors\s+([^;]+)/i);
      const frameBlockedReason = xfo
        ? `Target sends X-Frame-Options: ${xfo}`
        : frameAncestorsMatch && !frameAncestorsMatch[1].includes('*')
          ? `Target sends CSP frame-ancestors: ${frameAncestorsMatch[1].trim()}`
          : '';

      let previewHtml = '';
      if (isHtml && bodyText.trim()) {
        const previewDom = cheerio.load(bodyText);
        previewDom('script, noscript').remove();
        previewDom('*').each((_, el) => {
          if (el.type !== 'tag' || !el.attribs) return;
          for (const attr of Object.keys(el.attribs)) {
            if (/^on[a-z]+$/i.test(attr)) {
              previewDom(el).removeAttr(attr);
            }
          }
        });
        if (previewDom('base[href]').length === 0) {
          const safeBase = finalUrl.href.replace(/"/g, '&quot;');
          if (previewDom('head').length > 0) {
            previewDom('head').prepend(`<base href="${safeBase}" target="_blank">`);
          } else {
            previewDom('html').prepend(`<head><base href="${safeBase}" target="_blank"></head>`);
          }
        }
        previewHtml = previewDom.html().slice(0, 180_000);
      }

      const reactToolkit = analyzeReactToolkit($, isHtml ? bodyText : '');
      const reduxToolkit = analyzeReduxToolkit($, isHtml ? bodyText : '');
      const lightroomTools = analyzeLightroomTools($, finalUrl, isHtml ? bodyText : '');
      const serverDebug = analyzeServerDebug(headerMap, rawCookies, contentType, bodyText);
      const elementsTree = analyzeElementsTree($, isHtml);
      const networkRequests = analyzeNetworkRequests($, redirectChain, finalUrl, response.status, contentType, bodyBytes, isHtml);
      const cookies = analyzeCookiesDetail(rawCookies, finalUrl);
      const storage = analyzeStorageAudit($, finalUrl, isHtml ? bodyText : '', rawCookies.length);
      const consoleEntries = analyzeConsoleSignals($, finalUrl, isHtml);

      res.json({
        appVersion: APP_VERSION,
        source: 'live',
        inspectedAt: new Date().toISOString(),
        requestedUrl: rawUrl.trim(),
        finalUrl: finalUrl.toString(),
        statusCode: response.status,
        statusText: response.statusText || 'OK',
        contentType,
        contentEncoding,
        ttfbMs,
        totalMs,
        transferBytes: bodyBytes,
        truncated,
        redirectChain,
        pageTitle,
        metaDescription,
        lang,
        domElementCount: allElements,
        blockingScripts,
        issueCount,
        headers,
        metaTags,
        headings,
        tagBreakdown,
        assets,
        diagnostics,
        htmlSnippet,
        previewHtml,
        frameBlockedReason,
        reactToolkit,
        reduxToolkit,
        lightroomTools,
        serverDebug,
        elementsTree,
        networkRequests,
        cookies,
        storage,
        consoleEntries,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Website inspection failed.';
      res.status(400).json({ error: message });
    }
  });

  // Safe API/server probe endpoint supporting GET, HEAD, and OPTIONS on public URLs
  app.post('/api/probe', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const requestedMethod = typeof req.body?.method === 'string' ? req.body.method.toUpperCase() : 'GET';
    const method = ['GET', 'HEAD', 'OPTIONS'].includes(requestedMethod) ? requestedMethod : 'GET';

    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'Please provide a public server or API endpoint URL.' });
      return;
    }

    try {
      const targetUrl = await validatePublicUrl(rawUrl);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      const startedAt = Date.now();
      let response: globalThis.Response;
      try {
        response = await fetch(targetUrl.toString(), {
          method,
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': `WeDebug-Probe/${APP_VERSION}`,
            Accept: 'application/json, text/plain, */*',
          },
        });
      } catch (err) {
        clearTimeout(timer);
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error('Probe request timed out after 8 seconds.');
        }
        throw new Error('Unable to reach target server endpoint.');
      }

      const ttfbMs = Date.now() - startedAt;
      const headers: Array<{ key: string; value: string; note: string }> = [];
      response.headers.forEach((value, key) => {
        headers.push({ key, value, note: classifyHeader(key) });
      });
      headers.sort((a, b) => a.key.localeCompare(b.key));

      let bodyBytes = 0;
      let truncated = false;
      let bodyText = '';
      if (method !== 'HEAD' && response.body) {
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        const maxProbeBytes = 128 * 1024;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value) continue;
            if (bodyBytes + value.byteLength > maxProbeBytes) {
              const remain = maxProbeBytes - bodyBytes;
              if (remain > 0) chunks.push(value.slice(0, remain));
              bodyBytes = maxProbeBytes;
              truncated = true;
              await reader.cancel();
              break;
            }
            chunks.push(value);
            bodyBytes += value.byteLength;
          }
        } finally {
          clearTimeout(timer);
        }
        bodyText = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf-8');
      } else {
        clearTimeout(timer);
      }

      const contentType = response.headers.get('content-type') || 'unknown';
      let bodyPreview = bodyText;
      if (contentType.includes('json') && bodyText.trim()) {
        try {
          bodyPreview = JSON.stringify(JSON.parse(bodyText), null, 2);
        } catch {
          bodyPreview = bodyText;
        }
      }

      res.json({
        method,
        url: rawUrl.trim(),
        finalUrl: targetUrl.toString(),
        statusCode: response.status,
        statusText: response.statusText || 'OK',
        ttfbMs,
        totalMs: Date.now() - startedAt,
        contentType,
        bodyBytes,
        truncated,
        headers,
        bodyPreview: bodyPreview.slice(0, 12000),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Server probe failed.';
      res.status(400).json({ error: message });
    }
  });

  // Read-only explorer for the real Rust + Slint native project files
  app.get('/api/native-files', async (_req: Request, res: Response) => {
    try {
      const files = await listNativeFiles(NATIVE_ROOT);
      res.json({ root: 'wedebug-native', files });
    } catch {
      res.status(500).json({ error: 'Unable to list wedebug-native files.' });
    }
  });

  app.get('/api/native-file', async (req: Request, res: Response) => {
    const rel = typeof req.query.path === 'string' ? req.query.path : '';
    if (!rel) {
      res.status(400).json({ error: 'Missing file path.' });
      return;
    }

    const resolved = path.resolve(NATIVE_ROOT, rel);
    if (!resolved.startsWith(NATIVE_ROOT + path.sep)) {
      res.status(403).json({ error: 'Access outside wedebug-native is not allowed.' });
      return;
    }

    try {
      const content = await fs.readFile(resolved, 'utf-8');
      res.json({ path: rel, content });
    } catch {
      res.status(404).json({ error: 'File not found.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WeDebug Simulator v${APP_VERSION} running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
