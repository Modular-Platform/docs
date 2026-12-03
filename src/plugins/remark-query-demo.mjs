import { liveBlueprintMarkup } from '../lib/live-blueprint-markup.mjs';

export default function remarkQueryDemo() {
  return tree => {
    let index = 0;
    const walk = node => {
      if (!node.children) return;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        if (child.type === 'html' && /^<modular-query-demo>[\s\S]*<\/modular-query-demo>\s*$/.test(child.value.trim())) {
          node.children[i] = { type: 'html', value: liveBlueprintMarkup({ id: `guide-query-demo-${index++}` }) };
        } else walk(child);
      }
    };
    walk(tree);
  };
}
