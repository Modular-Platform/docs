// Turns a fenced code block marked `blueprint` into an interactive Blueprint graph.
//
// In the guide the block holds the text Unreal puts on the clipboard when nodes are copied
// (Ctrl+C in a graph). Anywhere else - GitHub, the packaged plugin, the Markdown and llms.txt
// files served for agents - it stays exactly that: text that can be pasted into the editor. On
// the site it is drawn by the `ueblueprint` web component, with a button that copies the text.
//
// Optional settings after the language, e.g. ```blueprint title="On Data -> Print" height=360 zoom=-2

const escapeHtml = (text) =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function parseMeta(meta) {
	const settings = {};
	for (const match of (meta ?? '').matchAll(/(\w+)=(?:"([^"]*)"|(\S+))/g)) {
		settings[match[1]] = match[2] ?? match[3];
	}
	return settings;
}

function render(text, meta) {
	const settings = parseMeta(meta);
	const height = /^\d+$/.test(settings.height ?? '') ? Number(settings.height) : 380;
	// Without a zoom of its own, the page picks the largest zoom that shows every node.
	const zoom = /^-?\d+$/.test(settings.zoom ?? '') ? settings.zoom : null;
	const title = settings.title ? escapeHtml(settings.title) : 'Blueprint';
	const source = escapeHtml(text.replace(/\s+$/, ''));
	return [
		'<figure class="bp-preview">',
		'<figcaption class="bp-preview__bar">',
		`<span class="bp-preview__title">${title}</span>`,
		'<span class="bp-preview__hint">Drag to pan, scroll to zoom. Copy, then paste into a Blueprint graph.</span>',
		'<button type="button" class="bp-preview__expand" aria-pressed="false">Expand</button>',
		'<button type="button" class="bp-preview__copy">Copy nodes</button>',
		'</figcaption>',
		zoom === null
			? `<ueb-blueprint style="--ueb-height: ${height}px" data-fit><template>${source}</template></ueb-blueprint>`
			: `<ueb-blueprint style="--ueb-height: ${height}px" data-zoom="${zoom}"><template>${source}</template></ueb-blueprint>`,
		'<details class="bp-preview__source"><summary>Clipboard text</summary>',
		`<pre><code>${source}</code></pre>`,
		'</details>',
		'</figure>',
	].join('');
}

function walk(node, visit) {
	if (!node.children) return;
	node.children.forEach((child, index) => {
		visit(child, index, node);
		walk(child, visit);
	});
}

export default function remarkBlueprint() {
	return (tree) => {
		walk(tree, (node, index, parent) => {
			if (node.type === 'code' && node.lang === 'blueprint') {
				parent.children[index] = { type: 'html', value: render(node.value, node.meta) };
			}
		});
	};
}
