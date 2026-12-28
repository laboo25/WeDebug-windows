import type { ElementNodeEntry } from './types';

/**
 * Reconstructs a concise CSS selector path from a flattened DOM tree list.
 * Shared across ElementsModule and InspectPreviewPane to avoid duplicate logic.
 */
export function buildSelectorPath(nodes: ElementNodeEntry[], targetIndex: number): string {
  const target = nodes[targetIndex];
  if (!target) return '';
  const chain: ElementNodeEntry[] = [target];
  let expectedDepth = target.depth - 1;

  for (let i = targetIndex - 1; i >= 0 && expectedDepth >= 0; i--) {
    if (nodes[i].depth === expectedDepth) {
      chain.unshift(nodes[i]);
      expectedDepth--;
    }
  }

  return chain
    .map((n) => {
      if (n.id) return `${n.tag}#${n.id}`;
      const firstCls = n.className.split('.').filter(Boolean)[0];
      return firstCls ? `${n.tag}.${firstCls}` : n.tag;
    })
    .join(' > ');
}

export function formatOpeningTag(node: ElementNodeEntry): string {
  const parts: string[] = [node.tag];
  if (node.id) parts.push(`id="${node.id}"`);
  if (node.className) parts.push(`class="${node.className.split('.').filter(Boolean).join(' ')}"`);
  if (node.attributes) parts.push(node.attributes);
  const open = `<${parts.join(' ')}>`;
  return node.textPreview ? `${open}${node.textPreview}</${node.tag}>` : open;
}

export function formatShortTag(node: ElementNodeEntry): string {
  const idPart = node.id ? `#${node.id}` : '';
  const cls = node.className.split('.').filter(Boolean).slice(0, 2).join('.');
  const clsPart = cls ? `.${cls}` : '';
  return `<${node.tag}${idPart}${clsPart}>`;
}
