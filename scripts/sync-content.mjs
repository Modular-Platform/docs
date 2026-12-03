// Copies each plugin's English user guide (Plugins/<Plugin>/Docs/Guide) into this site's content
// collection, under src/content/docs/<product>/.
//
// The guide is written to be read anywhere: inside the packaged plugin, on GitHub, in an editor.
// Starlight needs a little more, so this script adds it on the way in and changes nothing else:
//   - frontmatter: `title` from the page's first "# " heading (which is then dropped, Starlight
//     prints the title itself) and `description` from the first paragraph;
//   - README.md becomes the product's index page;
//   - links to sibling pages (`Concepts.md`, `JSON_Paths.md#strictness`) become site URLs
//     (`/docs/query/concepts/`, `/docs/query/json-paths/#strictness`). Anchors follow GitHub's
//     rules in both places, so they carry over unchanged.
//
// The output is committed, because the plugin sources are not available to the GitHub build.
// Edit the guide in the plugin, never the copies here, then run `npm run sync`.

import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = '/docs';

/** One entry per plugin. `slug` is the URL folder, `source` is relative to this site's root. */
const products = [
	{ slug: 'query', name: 'Modular Query', source: '../Plugins/ModularQuery/Docs/Guide' },
];

const pageSlug = (file) =>
	file === 'README.md' ? '' : file.replace(/\.md$/i, '').toLowerCase().replace(/_/g, '-');

const pageUrl = (product, file) => {
	const slug = pageSlug(file);
	return `${base}/${product.slug}/${slug ? `${slug}/` : ''}`;
};

/** First paragraph after the title, as plain text, cut at a sentence end near 200 characters. */
function describe(lines) {
	const paragraph = [];
	for (const line of lines) {
		if (line.trim() === '') {
			if (paragraph.length) break;
			continue;
		}
		if (/^(#|```|\||>|- |\d+\. |<)/.test(line.trim())) {
			if (paragraph.length) break;
			continue;
		}
		paragraph.push(line.trim());
	}
	const text = paragraph
		.join(' ')
		.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
		.replace(/[*_`]/g, '')
		.trim();
	if (text.length <= 200) return text;
	const cut = text.slice(0, 200);
	const end = cut.lastIndexOf('. ');
	return end > 80 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, '')}...`;
}

function convert(product, file, source, known) {
	const lines = source.replace(/\r\n/g, '\n').split('\n');
	const titleIndex = lines.findIndex((line) => line.startsWith('# '));
	if (titleIndex < 0) throw new Error(`${file}: no "# " title line`);
	const title = lines[titleIndex].slice(2).trim();
	const body = lines.slice(titleIndex + 1);
	const description = describe(body);

	const problems = [];
	let fence = null;
	const out = body.map((line) => {
		const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
		if (fenceMatch) {
			if (!fence) fence = fenceMatch[1];
			else if (line.trim().startsWith(fence)) fence = null;
			return line;
		}
		if (fence) return line;
		return line.replace(/\b(src|href)="Images\/([A-Za-z0-9_./-]+)"/g,
			(_, attribute, file) => `${attribute}="${base}/images/${product.slug}/${file}"`)
			.replace(/\]\(([A-Za-z0-9_-]+\.md)(#[^)\s]*)?\)/g, (match, target, anchor = '') => {
			if (!known.has(target)) {
				problems.push(`${file}: link to ${target}, which is not a page of this guide`);
				return match;
			}
			return `](${pageUrl(product, target)}${anchor})`;
		});
	});
	if (problems.length) throw new Error(problems.join('\n'));

	const sourcePath = path.posix.join(product.source.replace(/^\.\.\//, ''), file);
	const frontmatter = [
		'---',
		`# Generated from ${sourcePath} by scripts/sync-content.mjs - edit the source, not this file.`,
		`title: ${JSON.stringify(title)}`,
		...(description ? [`description: ${JSON.stringify(description)}`] : []),
		'---',
	];
	return `${frontmatter.join('\n')}\n${out.join('\n').replace(/^\n+/, '\n')}`;
}

for (const product of products) {
	const sourceDir = path.resolve(siteRoot, product.source);
	const targetDir = path.join(siteRoot, 'src', 'content', 'docs', product.slug);
	const contentRoot = path.join(siteRoot, 'src', 'content', 'docs');
	if (!targetDir.startsWith(`${contentRoot}${path.sep}`)) throw new Error('Content target must stay inside src/content/docs.');
	const files = (await readdir(sourceDir)).filter((name) => name.endsWith('.md')).sort();
	const known = new Set(files);

	await rm(targetDir, { recursive: true, force: true });
	await mkdir(targetDir, { recursive: true });
	const imageSource = path.join(sourceDir, 'Images');
	if (await stat(imageSource).catch(() => null)) {
		const imageTarget = path.join(siteRoot, 'public', 'images', product.slug);
		await mkdir(imageTarget, { recursive: true });
		await cp(imageSource, imageTarget, { recursive: true });
	}

	for (const file of files) {
		const source = await readFile(path.join(sourceDir, file), 'utf8');
		const target = file === 'README.md' ? 'index.md' : `${pageSlug(file)}.md`;
		await writeFile(path.join(targetDir, target), convert(product, file, source, known), 'utf8');
	}
	console.log(`${product.name}: ${files.length} pages from ${path.relative(siteRoot, sourceDir)}`);
}
