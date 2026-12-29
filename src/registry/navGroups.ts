import type { IconName } from '../components/ui';

export type NavLayoutMode = 'sidebar' | 'dock';

export interface NavEntry {
  id: string;
  label: string;
  icon: IconName;
}

export interface NavGroup {
  label: string;
  items: NavEntry[];
}

/**
 * Shared single source of truth for navigation groups used by both Sidebar and FloatingDock.
 * Mirrors the grouped items in wedebug-native/ui/main.slint.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Inspect',
    items: [
      { id: 'overview', label: 'Overview', icon: 'overview' },
      { id: 'elements', label: 'Elements', icon: 'elements' },
      { id: 'console', label: 'Console', icon: 'console' },
      { id: 'network', label: 'Network', icon: 'network' },
      { id: 'cookies', label: 'Cookies', icon: 'cookies' },
      { id: 'storage', label: 'Storage', icon: 'storage' },
    ],
  },
  {
    label: 'Analyze',
    items: [
      { id: 'diagnostics', label: 'Diagnostics', icon: 'diagnostics' },
      { id: 'assets', label: 'Assets & Links', icon: 'assets' },
      { id: 'performance', label: 'Performance', icon: 'performance' },
    ],
  },
  {
    label: 'Toolkits',
    items: [
      { id: 'react-toolkit', label: 'React Toolkit', icon: 'react-toolkit' },
      { id: 'redux-toolkit', label: 'Redux Toolkit', icon: 'redux-toolkit' },
      { id: 'lightroom-tools', label: 'Lightroom Tools', icon: 'lightroom-tools' },
    ],
  },
  {
    label: 'Connect',
    items: [
      { id: 'server-debug', label: 'Server & Runtime', icon: 'server-debug' },
      { id: 'remote', label: 'Remote', icon: 'remote' },
    ],
  },
];

export const SIMULATOR_NAV_GROUP: NavGroup = {
  label: 'Simulator',
  items: [
    { id: 'native-source', label: 'Native Source', icon: 'native-source' },
    { id: 'project', label: 'Project & Theme', icon: 'project' },
  ],
};

export function findNavEntry(id: string): NavEntry {
  for (const group of NAV_GROUPS) {
    const match = group.items.find((item) => item.id === id);
    if (match) return match;
  }
  const simMatch = SIMULATOR_NAV_GROUP.items.find((item) => item.id === id);
  if (simMatch) return simMatch;
  return NAV_GROUPS[0].items[0];
}
