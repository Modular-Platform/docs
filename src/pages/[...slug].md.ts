// Every page again, as Markdown, at its URL plus ".md" - /docs/query/quick-start.md next to
// /docs/query/quick-start/. This is the form an agent should read: no navigation, no scripts, and
// `blueprint` blocks left as the clipboard text they are. llms.txt lists these pages.
import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from 'astro';
import { getCollection } from 'astro:content';

export const getStaticPaths = (async () => {
	const docs = await getCollection('docs');
	return docs.map((entry) => ({ params: { slug: entry.id }, props: { entry } }));
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = ({ props }) => {
	const { entry } = props;
	const parts = [`# ${entry.data.title}`];
	if (entry.data.description) parts.push(`> ${entry.data.description}`);
	parts.push((entry.body ?? '').trim());
	return new Response(`${parts.join('\n\n')}\n`, {
		headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
	});
};
