# Modular Platform docs

Source of https://modular-platform.github.io/docs/ - the documentation for the Modular Platform
Unreal Engine plugins, built with [Astro Starlight](https://starlight.astro.build/) and published by
GitHub Actions on every push to `main`.

The pages are written once, for two readers:

- **People** get the site: navigation, search, light and dark themes, and Blueprint graphs drawn
  the way the editor draws them, with a **Copy nodes** button that puts the nodes on the clipboard
  ready to paste into a Blueprint graph.
- **Agents** get plain text: [`/docs/llms.txt`](https://modular-platform.github.io/docs/llms.txt)
  (index), `llms-full.txt` and `llms-small.txt` (every page in one file), a per-plugin file under
  `/docs/_llms-txt/`, and every page as Markdown at its URL plus `.md`
  (`/docs/query/quick-start.md`). Each HTML page also links its Markdown form with
  `<link rel="alternate" type="text/markdown">`.

## Where the text comes from

Each plugin keeps its English user guide in `Plugins/<Plugin>/Docs/Guide` - the copy that ships
inside the plugin and reads correctly on GitHub. `npm run sync` copies it into
`src/content/docs/<product>/`, adding the frontmatter Starlight needs and turning links between
pages into site URLs. **Edit the guide in the plugin, not the copies here**, then sync and commit.
The copies are committed because the plugin sources are not available to the GitHub build.

This folder expects to sit next to `Plugins/` in the ModularSystem project (it is
`ModularSystem/DocsSite`). The products and their source folders are listed at the top of
`scripts/sync-content.mjs`.

## Landing page

The landing page is `src/pages/index.astro`, styled by `src/styles/landing.css`.
Its plain-text counterpart is `src/content/docs/index.md`; keep the product facts
and guide links consistent in both. `DESIGN.md` records the approved branding and
the purpose of the landing page's layout. `src/styles/custom.css` applies the
brand colors to the Starlight documentation pages.

Product screenshots live beside the plugin guide in `Plugins/ModularQuery/Docs/Guide/Images`.
The sync command copies them to `public/images/query` and rewrites the guide's
relative HTML image links for the site. Keep explicit image dimensions in the guide.
The landing page's `QueryPreview.astro` reuses those same real editor captures.

The **Live Blueprint** tab is a browser teaching model with local fixtures. It is
also embedded in Quick Start using a standalone `<modular-query-demo>` block;
`remark-query-demo.mjs` expands that marker into server-rendered accessible markup.
The landing page and guide share the renderer and client controller. The model
illustrates Observe events, cache hits, refreshes and failures; it does not run
an Unreal VM, load arbitrary Blueprint code or send HTTP requests.
Run `npm run test:simulation` for deterministic model and markup tests.

## Blueprint previews

In a guide page, put the text Unreal copies (select nodes, Ctrl+C) in a fenced block marked
`blueprint`:

````markdown
```blueprint title="Fetch Query: POST and read the id" height=360
Begin Object Class=/Script/BlueprintGraph.K2Node_CallFunction Name="K2Node_CallFunction_0" ...
...
End Object
```
````

On the site it becomes an interactive graph (pan, zoom) drawn by
[ueblueprint](https://github.com/barsdeveloper/ueblueprint), with **Copy nodes** and the raw text
underneath. Everywhere else it stays copyable text. Options: `title`, `height` (pixels), `zoom`
(0 is 1:1, negative zooms out). Copy the text from a real graph, and paste it back into an empty
graph before publishing: if it pastes and compiles there, it will for readers.

## Commands

Node.js 22.23.4 or later (24 recommended).

| Command | |
|---|---|
| `npm ci` | Install the pinned dependencies |
| `npm run sync` | Copy the plugin guides into `src/content/docs/` |
| `npm run dev` | Preview at http://localhost:8100/docs/ while writing |
| `npm run build` | Build the static site into `dist/` |

## Adding a plugin

1. Add it to `products` in `scripts/sync-content.mjs` (URL folder, name, guide folder).
2. Add its section to `sidebar` in `astro.config.mjs`, a `customSets` entry and a
   `markdownPageList(...)` line for `starlight-llms-txt`, then update the landing page
   (`src/pages/index.astro`) and its Markdown counterpart (`src/content/docs/index.md`).
3. `npm run sync && npm run build`, then commit.
