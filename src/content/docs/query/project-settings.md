---
# Generated from Plugins/ModularQuery/Docs/Guide/Project_Settings.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Project Settings"
description: "Modular Query has one settings page, under Project Settings > Plugins > Modular Query, with three settings: the Base Url, the Default Options for Query Definitions, and a switch that keeps raw..."
---

Modular Query has one settings page, under **Project Settings > Plugins > Modular Query**, with three settings: the Base Url, the Default Options for Query Definitions, and a switch that keeps raw response text. This page lists each setting with its default, its unit, what it does and, as important, what it does not affect.

See also: [Query Definitions](/docs/query/query-definitions/#options-and-how-they-layer), [Blueprint Nodes](/docs/query/blueprint-nodes/), [Cpp API](/docs/query/cpp-api/).

## Contents

- [The settings at a glance](#the-settings-at-a-glance)
- [Where the settings are stored](#where-the-settings-are-stored)
- [Base Url](#base-url)
- [Default Options](#default-options)
- [Query Options](#query-options)
- [Keep Raw Body By Default](#keep-raw-body-by-default)
- [Values for a shipped game](#values-for-a-shipped-game)

## The settings at a glance

| Setting as shown | Category | Ini key | Default | Applies to |
|---|---|---|---|---|
| **Base Url** | Network | `BaseUrl` | empty | Every relative URL: Query Definitions (assets and rows) and the **Url** pin of the plain **Observe Query** and **Fetch Query** nodes |
| **Default Options** | Cache | `DefaultOptions` | the built-in defaults below | Query Definitions only (assets and rows) that do not tick **Override Options** |
| **Keep Raw Body By Default** | Debug | `bKeepRawBodyByDefault` | off | Every query in the project |

## Where the settings are stored

The settings class is declared `config = Game, defaultconfig`. Editing a setting in Project Settings writes it to the project's **`Config/DefaultGame.ini`**. The section name is the class path, `/Script/ModularQuery.MQSettings`:

```ini
[/Script/ModularQuery.MQSettings]
BaseUrl=https://api.example.com
DefaultOptions=(StaleTimeSeconds=30.000000,CacheTimeSeconds=300.000000,MaxRetries=2,RetryBaseDelaySeconds=0.500000,RetryMaxDelaySeconds=30.000000,TimeoutSeconds=20.000000,bRefetchOnObserve=True,bKeepRawBody=False)
bKeepRawBodyByDefault=False
```

`DefaultOptions` is a struct, so it is one line with all eight fields. The editor writes this line when you change Default Options; the layout of the numbers comes from the engine, and the safest way to get the line right is to change the value in Project Settings once and copy what the editor wrote.

Because the file is `DefaultGame.ini`, the engine's normal configuration layering applies: a platform file such as `Config/Windows/WindowsGame.ini` can override the same section. That is how you point different builds at different servers; see [Base Url](#base-url).

## Base Url

| | |
|---|---|
| Ini key | `BaseUrl` |
| Type | String |
| Default | empty |

Prepended to any URL that is not already absolute: the **Url Template** of a Query Definition (asset or DataTable row), and the **Url** pin of the plain **Observe Query** and **Fetch Query** nodes.

How it is joined:

| URL | Base Url | Result |
|---|---|---|
| `https://other.test/x` or `http://other.test/x` (any letter case in the scheme) | anything | `https://other.test/x`, unchanged |
| `/api/y` | `https://x.test/` | `https://x.test/api/y` |
| `/api/y` | `https://x.test` | `https://x.test/api/y` |
| `api/y` | `https://x.test` | `https://x.test/api/y` |
| `api/y` | `https://x.test/` | `https://x.test/api/y` |
| `/v1/y` | `https://x.test/api` | `https://x.test/api/v1/y` |
| `/api/y` | empty | `/api/y`, unchanged |
| `//other.test/x` or `ftp://other.test/x` | `https://x.test` | `https://x.test//other.test/x` and `https://x.test/ftp://other.test/x`: only `http://` and `https://` count as absolute, so anything else is a path |
| ` https://other.test/x ` (spaces or a line break around it) | anything | `https://other.test/x`: whitespace around the URL, and around the Base Url, is dropped before anything is decided |

Exactly one slash is placed between them, whichever side already has one. The Base Url is joined as plain text, so it may carry its own path.

The point of the setting is that a definition says `/api/users/{UserId}` and nothing else, so pointing the whole project at a staging backend is one setting, not an edit to every asset. Leave it empty if every URL in the project is absolute.

What it does **not** affect:

- **Absolute URLs.** A URL that starts with `http://` or `https://` (in any letter case) is used as it is, even when a Base Url is set. Those are the only two schemes a request can be sent to, so nothing else is treated as absolute.
- **An empty URL.** The Base Url never stands in for a missing URL. A plain node whose **Url** pin is empty, or only spaces, sends nothing and reports Error Kind **Invalid Request**; a Query Definition whose **Url Template** is empty, or resolves to nothing, is refused the same way. Either would otherwise request the root of the API, a real request to a real address that nobody wrote. (`UMQSettings::ResolveUrl` itself, called with an empty or all-space string, returns the Base Url: a C++ caller for whom an empty URL is a mistake has to check for that first.)
- **A URL you put into a request yourself in C++.** `FMQRequestSpec::Url` is sent as given. Call `UMQSettings::ResolveUrl` yourself if you want the join.
- **The Query Workbench.** It sends the URL as typed. Its **Generate > Query Definition** action turns a URL that sits under the Base Url into a relative one; see [Workbench](/docs/query/workbench/).
- **The Base Url itself is not a template.** Braces in it are literal text.

When it is read: a Query Definition reads the setting every time its request is built, which is before every request is sent (the first fetch, each refetch and each automatic retry); a plain node reads it once, when the node runs.

### One Base Url per environment

The plugin has no environment concept of its own. These are standard engine mechanisms, and none of them has been tested here with a packaged build:

1. **A platform or build-specific ini.** Put the section in `Config/Windows/WindowsGame.ini` (or another layer your build pipeline stages) with the other server's address. Settings in `DefaultGame.ini` are overridden by the more specific file.
2. **The command line,** in the editor and in non-Shipping builds:

   ```
   -ini:Game:[/Script/ModularQuery.MQSettings]:BaseUrl=https://staging.example.com
   ```

   The engine ignores this switch in Shipping client builds (it is compiled in for non-Shipping builds and dedicated servers).
3. **C++, before the first query is built:**

   ```cpp
   GetMutableDefault<UMQSettings>()->BaseUrl = TEXT("https://staging.example.com");
   ```

   This needs `#include "Core/MQSettings.h"` and the `DeveloperSettings` module in your module's dependencies. It affects requests built after the assignment.

## Default Options

| | |
|---|---|
| Ini key | `DefaultOptions` |
| Type | Query Options (struct, eight fields) |
| Default | the built-in defaults, listed in [Query Options](#query-options) |

The cache, retry and timeout policy of every Query Definition, asset or DataTable row, that does not tick its own **Override Options**.

Options are decided in three layers, and **each layer replaces the previous one as a whole**. Values are never mixed field by field.

1. These Default Options.
2. The Query Definition's own **Options**, if its **Override Options** box is ticked.
3. The **Options** pin of a Query Definition node, if that node's **Override Options** is ticked.

Default Options are followed live: a change takes effect for queries started afterwards, without touching any definition.

What it does **not** affect:

- **The plain Observe Query and Fetch Query nodes.** They take a URL, not a definition. They use their **Options** pin exactly as given, and the pin starts out at the built-in defaults, not at the project's Default Options.
- **A Query Definition that ticks Override Options.** Every value of its own **Options** is used, including the ones left at their defaults.
- **A node that ticks Override Options,** for that one call.
- **Requests you build by hand in C++.** `FMQQueryRequest::Options` is whatever you put there. A request built with `UMQQueryDefinition::BuildRequest` or `FMQQueryDefinitionRef::BuildRequest` takes the definition's effective options, which are these Default Options unless the definition overrides them.
- **Data written with `SetQueryData` for a key that no request has registered.** That entry starts with the built-in defaults.
- **Queries that already exist.** The options a query uses are taken when a node starts observing it, or when a Fetch Query call registers it. A cached query remembers one description of how to fetch it (URL, headers and options), and every registration replaces it, even one that was answered from the cache. Two nodes that share a key but disagree about the options overwrite each other; use one key with one request description.

## Query Options

The eight fields of the struct, used by Default Options, by the **Options** of a definition, and by the **Options** pin of every node. All durations are in **seconds**. The ranges are limits on the editor fields; what a value outside them does at runtime (for example a timeout of 0) is untested.

| Field as shown | Ini key | Default | Range | Meaning |
|---|---|---|---|---|
| **Stale Time Seconds** | `StaleTimeSeconds` | 30 | 0 and up | How long after a successful fetch the data counts as fresh. While it is fresh, a node that asks for the query is answered from the cache without a request. 0 means always stale: the data is never fresh, not even in the moment it arrives. Time alone fetches nothing: there is no polling. Staleness is looked at when a node starts observing, when a Fetch Query asks, and when you invalidate |
| **Cache Time Seconds** | `CacheTimeSeconds` | 300 | 0 and up | How long a query that **nothing** is observing stays in memory before it is dropped. The clock starts when the last observer goes away; while anything observes the query it is never dropped, however old its data is. This is not how long data counts as fresh (that is Stale Time). It decides whether a screen that is reopened finds the previous data still there to show at once |
| **Max Retries** | `MaxRetries` | 2 | 0 to 10 | Attempts after the first one. 0 disables retry. Only a request whose verb is GET or HEAD is ever retried automatically, and only after a Timeout, a Connection Failed, or an HTTP status of 408, 429 or 500 to 599. A POST that timed out may already have been processed by the server; its first failure is final whatever this is set to |
| **Retry Base Delay Seconds** | `RetryBaseDelaySeconds` | 0.5 | 0 and up | The wait before the first retry. Each further retry waits twice as long as the one before, varied at random by up to a quarter, and never longer than Retry Max Delay Seconds |
| **Retry Max Delay Seconds** | `RetryMaxDelaySeconds` | 30 | 0 and up | The longest wait between two attempts. It is also the longest server-requested delay (a `Retry-After` header) the query will sit out. A server asking for more than this ends the fetch with the error; the requested delay stays on the error's **Retry After Seconds** for game code to act on |
| **Timeout Seconds** | `TimeoutSeconds` | 20 | 0.1 and up | How long one request may take before it fails with a Timeout error. Applies to each attempt separately, not to the whole sequence of retries |
| **Refetch On Observe** | `bRefetchOnObserve` | on | | When a node starts observing a query whose cached data is stale, hand over that data at once and fetch a fresh copy in the background. Turn off to keep stale data until something invalidates or refetches the query. Only observing is affected. See below |
| **Keep Raw Body** | `bKeepRawBody` | off | | Keep the response text exactly as it arrived, next to the parsed data, so that **Get Query Debug Info** can show it. A second copy of the response stays in memory. For debugging only |

More on the rules behind these:

- **Refetch On Observe** only decides one case: data that has merely aged past its Stale Time. A query that has never loaded, or whose last fetch failed or was cancelled, is always fetched when a node starts observing it, and so is a query that **Invalidate Query** marked stale. It does not govern **Fetch Query**: that node asks for current data, so with a GET or HEAD verb it always fetches data that has aged past its Stale Time or been invalidated, whatever this option says. The option is about a screen that would rather go on showing what there is than cause a request by opening.
- **Retried errors.** A retried failure keeps the query in Fetch Status Paused while it waits; nothing fires on the Observe pins until the last retry has failed. An HTTP 401 is never retried by this rule; see [Authentication](/docs/query/authentication/).
- **The time to give up.** The longest an Observe node can stay in its first load before **On Error** fires is `(Max Retries + 1) x Timeout Seconds` plus the waits between attempts. With the defaults that is up to 3 x 20 s plus about 0.5 s and 1 s, roughly a minute. A `Retry-After` header from the server can lengthen each wait, up to Retry Max Delay Seconds.

## Keep Raw Body By Default

| | |
|---|---|
| Ini key | `bKeepRawBodyByDefault` |
| Type | Boolean |
| Default | off |

Keeps the raw text of every response on its cache entry, for every query in the project. A query keeps its raw body when this is on **or** when its own Options have **Keep Raw Body** ticked: either one is enough, so turning this off does not switch it off for a query that asks for it itself.

It is useful while developing, because it lets a response be inspected as it arrived (the **Raw Body** field of **Get Query Debug Info**). In a shipped game it pins a second full copy of every payload in memory for no runtime benefit. Leave it off outside of debugging.

What it does **not** affect: nothing in a graph can read the raw body except **Get Query Debug Info**, and the parsed data is the same either way.

## Values for a shipped game

These are suggestions, not rules; the plugin does not enforce any of them.

| Setting | Suggestion |
|---|---|
| Base Url | The production server's HTTPS address, set in `DefaultGame.ini` or a more specific layer. A trailing slash is not needed |
| Stale Time Seconds | The default of 30 is a reasonable start for lists and panels. Raise it for data that rarely changes (a catalogue: 300 or more); use 0 where every screen open must ask the server |
| Cache Time Seconds | The default of 300 keeps a screen instant when it is reopened within five minutes. Lower it for large responses you do not want held in memory |
| Max Retries | 2 is a good start. Keep it small: each retry delays the **On Error** pin |
| Retry Base and Max Delay | The defaults (0.5 s, 30 s) suit most servers. A lower Max Delay shortens how long a server's `Retry-After` is honoured |
| Timeout Seconds | 20 s is generous for an interactive screen. Consider 5 to 10 s for HUD and menu requests, and remember it is per attempt |
| Refetch On Observe | Keep it on |
| Keep Raw Body, Keep Raw Body By Default | Off |

Per-endpoint exceptions belong on the Query Definition (**Override Options**), not in the project defaults, and a per-call exception on the node.
