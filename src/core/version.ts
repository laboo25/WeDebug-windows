/**
 * Single source of truth for WeDebug Simulator version metadata.
 * Mirrors wedebug-native/src/core/version.rs.
 * Bump convention: major-update.new-feature.fix-bug
 */
export const APP_INFO = {
  name: 'WeDebug',
  version: '0.16.1',
  channel: 'beta',
  fullVersion: '0.16.1-beta',
  license: 'MIT',
  mainStack: 'Rust + Slint',
  mainFolder: 'wedebug-native/',
  windowsSetupExe: 'WeDebug-v0.16.1-setup-x64.exe',
  windowsPortableExe: 'WeDebug-v0.16.1-portable-x64.exe',
  roadmapFile: 'beta-version.md',
  nextRoadmapFile: 'release-v1.md',
} as const;

export const ACCENT_PRESETS = [
  { id: 'cobalt', label: 'Cobalt', swatch: '#2563eb' },
  { id: 'emerald', label: 'Emerald', swatch: '#059669' },
  { id: 'amber', label: 'Amber', swatch: '#d97706' },
  { id: 'slate', label: 'Slate', swatch: '#475569' },
] as const;

export type AccentPresetId = (typeof ACCENT_PRESETS)[number]['id'];
