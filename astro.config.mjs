// @ts-check
import { unified } from '@astrojs/markdown-remark';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import { readdirSync, readFileSync } from 'node:fs';
import starlightLlmsTxt from 'starlight-llms-txt';
import remarkBlueprint from './src/plugins/remark-blueprint.mjs';
import remarkQueryDemo from './src/plugins/remark-query-demo.mjs';

// Served by GitHub Pages from the Modular-Platform/docs repository: https://modular-platform.github.io/docs/
// Each plugin has its own folder (query/, ...), filled by `npm run sync` from the plugin's Docs/Guide.
const site = 'https://modular-platform.github.io';
const base = '/docs';

/** One Markdown list line per page of a product, linking the page's .md twin, for llms.txt. */
function markdownPageList(product) {
	const dir = new URL(`./src/content/docs/${product}/`, import.meta.url);
	return readdirSync(dir)
		.filter((file) => file.endsWith('.md'))
		.sort((a, b) => (a === 'index.md' ? -1 : b === 'index.md' ? 1 : a.localeCompare(b)))
		.map((file) => {
			const text = readFileSync(new URL(file, dir), 'utf8');
			const title = JSON.parse(text.match(/^title: (.*)$/m)?.[1] ?? '""');
			const description = JSON.parse(text.match(/^description: (.*)$/m)?.[1] ?? '""');
			const path = file === 'index.md' ? product : `${product}/${file.replace(/\.md$/, '')}`;
			return `- [${title}](${site}${base}/${path}.md)${description ? `: ${description}` : ''}`;
		})
		.join('\n');
}

export default defineConfig({
	site,
	base,
	markdown: {
		processor: unified({ remarkPlugins: [remarkBlueprint, remarkQueryDemo] }),
	},
	integrations: [
		starlight({
			title: 'Modular Platform',
			logo: {
				light: './src/assets/brand/logo-horizontal-ink.svg',
				dark: './src/assets/brand/logo-horizontal-white.svg',
				replacesTitle: true,
			},
			favicon: '/favicon.svg',
			description:
				'Documentation for the Modular Platform plugins for Unreal Engine: Modular Query, cached and deduplicated JSON queries for Blueprint and C++.',
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/Modular-Platform' }],
			customCss: ['./src/styles/custom.css'],
			components: {
				Head: './src/components/Head.astro',
				PageTitle: './src/components/PageTitle.astro',
			},
			plugins: [
				starlightLlmsTxt({
					projectName: 'Modular Platform',
					description:
						'Unreal Engine 5 plugins. Modular Query fetches JSON over HTTP, caches it by query key, shares one request between all observers, and keeps Blueprint widgets up to date; it ships Blueprint nodes, Query Definition assets, a C++ API and an editor Query Workbench.',
					details: [
						'- Every page is also available as Markdown: add `.md` to its URL without the trailing slash, e.g. `https://modular-platform.github.io/docs/query/quick-start.md`.',
						'- Blocks marked `blueprint` contain Unreal Blueprint clipboard text: paste it into a Blueprint graph to get the nodes shown.',
						'- Placeholders such as `{PlayerId}` and `{AuthToken}` are part of the plugin\'s template syntax, not values to fill in.',
						'',
						'Modular Query pages, as Markdown:',
						'',
						markdownPageList('query'),
					].join('\n'),
					customSets: [
						{
							label: 'Modular Query',
							paths: ['query/**'],
							description: 'everything about the Modular Query plugin, from the quick start to the C++ API',
						},
					],
					customSelectors: { all: ['ueb-blueprint', '.bp-preview__bar', '.agent-links'] },
				}),
			],
			sidebar: [
				{
					label: 'Modular Query',
					items: [
						{ label: 'Overview', slug: 'query' },
						{ label: 'Getting started', items: ['query/quick-start', 'query/concepts'] },
						{ label: 'Guides', items: ['query/authentication', 'query/workbench'] },
						{
							label: 'Reference',
							items: [
								'query/blueprint-nodes',
								'query/query-definitions',
								'query/json-paths',
								'query/project-settings',
							],
						},
						{ label: 'Advanced', collapsed: true, items: ['query/manual-blueprint-setup', 'query/cpp-api'] },
						'query/limitations',
					],
				},
			],
		}),
	],
});
