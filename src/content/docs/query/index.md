---
# Generated from Plugins/ModularQuery/Docs/Guide/README.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Modular Query"
description: "Modular Query manages server state in your Unreal Engine project. You describe a piece of data by a query key, and the plugin fetches it over HTTP, parses the JSON, caches it, and tells every widget..."
---

Modular Query manages server state in your Unreal Engine project. You describe a piece of data by a query key, and the plugin fetches it over HTTP, parses the JSON, caches it, and tells every widget or actor that is watching it when it changes. A Blueprint node *observes* a query, and the plugin takes care of sharing one request between all observers, serving cached data while it fetches a fresh copy, retrying transient failures, and refetching when you invalidate a key.

## Start with a Query Definition

Try your endpoint in **Tools > Modular Query > Query Workbench**, click **Generate > Query Definition...**, and save the asset. In Blueprint, choose it on **Observe Query (Definition, Named Pins)** and supply the values it asks for.

<figure class="doc-preview doc-preview--node">
<a href="/docs/images/query/Observe_Query_Definition.png"><img src="/docs/images/query/Observe_Query_Definition.png" alt="A real Observe Query (MQ_GetUser) node with its definition selected and User Id set to 1." width="359" height="273" loading="lazy" /></a>
<figcaption>The endpoint and query key live in MQ_GetUser. This call only supplies User Id.</figcaption>
</figure>

[Create your first query](/docs/query/quick-start/), or [open the Workbench guide](/docs/query/workbench/) for the editor tool's controls.

## What it handles

Modular Query works with JSON responses over HTTP. Use **Observe Query** for data your screen keeps showing, or **Fetch Query** for a one-off result. Query Definitions keep endpoint configuration in reusable assets. The design follows the approach popularised by TanStack Query in web development; binary transfers, streaming and sockets are outside its scope.

This is version 0.1.0 and the plugin descriptor marks it as Beta.

## Requirements

| | |
|---|---|
| Unreal Engine | 5.8 |
| Platform | Win64 |

Win64 is the only platform the plugin has been built and tested on. The descriptor restricts all three of its modules to Win64, so a build for any other platform does not contain the plugin's code. Other engine versions are untested. See [Limitations](/docs/query/limitations/).

You need network access to the server you query. The examples in this guide use the public test service `https://jsonplaceholder.typicode.com`. It is an example service that belongs to a third party; substitute your own API when you build something real.

## Enable the plugin

1. Open **Edit > Plugins**.
2. Search for **Modular Query** (category *Networking*) and tick **Enabled**.
3. Restart the editor when it asks.

For a C++ project, also add the module to your `*.Build.cs` and list the plugin in your `.uproject`:

```csharp
PublicDependencyModuleNames.Add("ModularQuery");
```

```json
"Plugins": [
    { "Name": "ModularQuery", "Enabled": true }
]
```

A Blueprint-only project needs nothing beyond enabling the plugin.

After enabling it, you will find:

- The nodes in the Blueprint context menu under **Modular Query**. Search for `Observe Query`, `Fetch Query`, `Invalidate Query` or `Get String Path`.
- The settings in **Project Settings > Plugins > Modular Query**.
- The Query Workbench in **Tools > Modular Query > Query Workbench**.
- A **Query Definition** asset class, created from the Content Browser as described in [Quick Start](/docs/query/quick-start/).

## Where to start

New to the plugin: read [Quick Start](/docs/query/quick-start/) to create and use your first Query Definition, then [Concepts](/docs/query/concepts/) for caching and refresh behaviour.
The recommended route is to generate a Query Definition in the Workbench and choose it on a Blueprint node. Raw request wiring is covered separately in [Manual Blueprint Setup](/docs/query/manual-blueprint-setup/).

## Contents

| Page | What it covers |
|---|---|
| [Quick Start](/docs/query/quick-start/) | Generate a Query Definition in the Workbench, then use it on a Blueprint node. |
| [Manual Blueprint Setup](/docs/query/manual-blueprint-setup/) | Optional raw-node setup, JSON reads, and a pasteable request graph. |
| [Concepts](/docs/query/concepts/) | Query keys, fresh and stale data, Cache Time, retries, verbs, error kinds and the lifecycle. |
| [Authentication](/docs/query/authentication/) | Send a token with `{AuthToken}`, log in and out from Blueprint, or write an `IMQAuthProvider` in C++. |
| [Workbench](/docs/query/workbench/) | Send a request from the editor, browse the JSON response, copy paths and generate a Query Definition. |
| [Limitations](/docs/query/limitations/) | What the plugin does not do, which platforms it supports, and the changelog. |
| [Blueprint Nodes](/docs/query/blueprint-nodes/) | Reference for every node and pin. |
| [Query Definitions](/docs/query/query-definitions/) | Reference for Query Definition assets, DataTable rows and `{Placeholder}` templates. |
| [JSON Paths](/docs/query/json-paths/) | Reference for the path syntax used by the JSON nodes. |
| [Project Settings](/docs/query/project-settings/) | Reference for the settings under **Plugins > Modular Query**. |
| [C++ API](/docs/query/cpp-api/) | Reference for using the plugin from C++. |
