---
title: Modular Platform
description: Focused Unreal Engine plugins for Blueprint and C++, starting with Modular Query for cached and shared server data.
template: splash
hero:
  tagline: Unreal Engine plugins for server data, built for Blueprint and C++.
  image:
    file: ../../assets/brand/mark.svg
    alt: Modular Platform logo
  actions:
    - text: Modular Query
      link: /docs/query/
      icon: right-arrow
    - text: Quick Start
      link: /docs/query/quick-start/
      variant: minimal
---

## Your game. One module at a time.

Focused plugins for Unreal Engine. Bring server data into your game with Modular Query, then build from there.

## Pick the system you need

- **[Modular Query](/docs/query/)** - fetch JSON over HTTP, cache it by query key, share one request between every widget that watches it, and keep them up to date. Blueprint nodes, Query Definition assets, a C++ API and an editor Query Workbench. Unreal Engine 5.8, Win64.
- **Modular Steam** - Steam integration, in development. Documentation will follow when it is ready.

Modular Query is version 0.1.0 beta. Win64 and Unreal Engine 5.8 are the current supported platform and engine version. Read [Supported versions and limitations](/docs/query/limitations/) before choosing it for a project.

## Same data. Shared work.

A profile panel, a player card, and a HUD can observe the same query key, such as `Users/1`. Modular Query shares one in-flight HTTP request and cached response between them. Show cached data during a stale refresh, and invalidate related queries when your game needs fresh data. [Read the query concepts](/docs/query/concepts/).

[Watch the 45-second explainer](/docs/videos/modular-query-how-it-works.mp4) (MP4, 1.6 MB, silent with on-screen captions). It shows three widgets sharing one request for `Users/1`, cached data shown at once while a stale query refreshes in the background, invalidating the key, and the two editor steps: generating a Query Definition in the Workbench and selecting it on Observe Query.

## Define the query. Use it in your game.

Try an endpoint in the Query Workbench, generate a Query Definition, and select that asset on a Blueprint query node. The definition holds the endpoint and cache key; each call supplies values such as `UserId`. The landing page includes a live Blueprint teaching model, real editor captures, and an optional C++ excerpt. The browser model uses local fixtures to demonstrate loading, cached results, refreshes and failures; it does not run Unreal code or make HTTP requests.

## Put it in your project

- [Create your first query](/docs/query/quick-start/): generate a Query Definition in the Workbench, then select it on a Blueprint query node.
- [Try your API in the editor](/docs/query/workbench/): send a request, inspect the response, and create a Query Definition.
- [Work directly in C++](/docs/query/cpp-api/): use the Query Client to observe data and manage the cache from code.

## For agents

These docs are written to be read by tools as well as people.

- [`/docs/llms.txt`](/docs/llms.txt) - the index: what each plugin is and where its pages are.
- [`/docs/llms-full.txt`](/docs/llms-full.txt) - every page in one file. [`/docs/llms-small.txt`](/docs/llms-small.txt) is the same, condensed.
- Any page as Markdown: add `.md` to its URL, e.g. [`/docs/query/quick-start.md`](/docs/query/quick-start.md).
- Blocks marked `blueprint` hold Unreal's Blueprint clipboard text, so the nodes they describe can be pasted straight into a graph.
