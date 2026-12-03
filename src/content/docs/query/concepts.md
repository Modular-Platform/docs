---
# Generated from Plugins/ModularQuery/Docs/Guide/Concepts.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Concepts"
description: "After this page you can choose query keys, predict when the plugin sends a request, and tell what each state and each error means. Read it once before you design the keys of a real project."
---

After this page you can choose query keys, predict when the plugin sends a request, and tell what each state and each error means. Read it once before you design the keys of a real project.

## A query

A *query* is three things that share one name: a **key**, a **request** (URL, verb, headers, body), and a **cached entry** that holds the latest data, the latest error and some timing information. Every node that uses the same key reads and writes the same entry. That is how two widgets that show the same player share one request and one copy of the data.

## Query keys

A key is an ordered list of text segments, the most general first:

```text
Inventory                  all inventories
Inventory/123              one player's inventory
Inventory/123/Weapons      one slice of it
```

Rules:

- Segments are compared exactly, including upper and lower case. `Inventory` and `inventory` are two different queries.
- Prefix matching works on whole segments. The key `Inventory` covers `Inventory/123` and `Inventory/123/Weapons`. It does not cover `InventoryLog`. The key `Inventory/12` does not cover `Inventory/123`.
- Numbers are stored as text. Use **Set Query Param Int** to put a whole number into a definition's placeholder.
- A key with no segments is empty, and no node accepts it as a real key.

### How to choose keys

Treat the key as the identity of the data, not of the request.

| Do | Do not |
|---|---|
| Put every value that changes the answer into the key: user id, page number, filter. | Use the same key for two different answers. They would overwrite each other. |
| Put the general part first and the specific part last, so a prefix covers the family. | Use the URL as the key. Two URLs can name one resource, and one URL can name several once the query string varies. |
| Use one key for one endpoint with one set of values. | Put a token or any secret in a key. A key is printed in logs and debug info. |
| Keep the case consistent. Define keys in one place, such as a Query Definition. | Build the same key by hand in five graphs. |

A query remembers one description of how to fetch it, and every node that starts observing or fetching it replaces that description, even when the node is answered from the cache and sends nothing. Two nodes that use the same key but different URLs, headers or options therefore share the same data, and the next refetch, invalidation or retry uses the request and options of whichever node registered last. This is almost never what you want, so give each distinct request its own key.

A Query Definition builds its key from the **Query Key Template**, for example `Inventory` and `{UserId}`. **Get Query Key From Definition** and **Get Query Key From Table Row** give you that key back from a graph, so you can invalidate exactly that query.

Nodes for keys: **Make Query Key** (a root plus any number of segments), **Make Query Key From Segment** (one segment, written exactly as given, so `Inventory/123` is one segment that contains a slash), **Append Query Key Segment**, and **Query Key To String** (for logs: `Inventory/123`, with `/` inside a segment written `%2F`).

### The empty key

An unwired **Key** pin is an empty key, and as a prefix an empty key would match every query in the cache. So the plugin refuses it:

- **Observe Query** and **Fetch Query** fire **On Error** or **Failed** with an `Invalid Request` error.
- **Invalidate Query**, **Remove Queries**, **Refetch Query** and **Cancel Query Fetch** do nothing and log a warning to `LogModularQuery`.
- To act on every query, use **Invalidate All Queries** or **Clear Query Cache**. Their names say what they do.

## Fresh, stale and evicted

Cached data goes through three stages.

```text
fetched ---- fresh ----> stale --------------> evicted
         Stale Time              (no observer for
         Seconds                  Cache Time Seconds)
```

| Stage | What it means | What a node that starts now gets |
|---|---|---|
| Fresh | The last successful fetch is younger than **Stale Time Seconds** and nobody has invalidated it. | The cached data. No request. |
| Stale | The data is older than Stale Time Seconds, was invalidated, or does not exist yet. | **Observe Query:** the cached data at once, and a fresh copy fetched in the background. **Fetch Query** (GET or HEAD): waits for the refreshed data. |
| Evicted | Nothing observed the query for **Cache Time Seconds**, so it was removed from memory. | The same as a first load: nothing to show, a request is sent. |

### Stale Time Seconds

How long after a successful fetch the data counts as fresh. The default is 30 seconds. `0` means always stale: the data is never fresh, not even in the moment it arrives. With `0`, every **Fetch Query** (GET or HEAD) sends a request, and every node that starts observing fetches again in the background (while **Refetch On Observe** is on).

Staleness is checked at specific moments: when a node starts observing, when **Fetch Query** runs, and when you invalidate. Nothing refetches by itself while data ages on screen, and no node fires because a timestamp passed. If you want polling, call **Invalidate Query** from a timer.

The **Is Stale** value in a state is a snapshot taken when that state was produced. To ask again later, read a new state with **Get Query State**.

### Refetch On Observe

When a node starts observing a stale query, the plugin hands over the stale data and refetches in the background. Turn **Refetch On Observe** off to keep stale data until something invalidates or refetches the query. It only concerns nodes that observe, and only data that has merely aged. A query with nothing to show is always fetched, and a query you invalidated is always fetched again the next time something asks for it.

**Fetch Query** (GET or HEAD) is not affected by the switch. It asks for current data, so it fetches data that has aged or been invalidated whatever **Refetch On Observe** says, and answers from the cache only while the data is fresh.

### Cache Time Seconds

How long a query that **nothing is observing** stays in memory. The default is 300 seconds. Read this carefully, because it is easy to mistake for freshness:

- The clock starts when the last observer goes away, not when the data was fetched.
- While anything observes the query it is never dropped, however old the data is.
- It does not decide whether data is fresh. That is Stale Time Seconds.
- Its purpose is to let a screen that closes and reopens find its previous data still there to show immediately.
- A **Fetch Query** result counts too: after the call is answered, the query stays in memory for Cache Time Seconds. `0` drops it at the next tick after the last observer leaves.

Example with the defaults: a widget opens at t = 0 and the data arrives. At t = 10 the widget closes, so the entry will be evicted at t = 310. If a widget opens again at t = 100, it receives the old data at once. The data is stale by then (older than 30 seconds), so a refresh starts and the entry is no longer a candidate for eviction. If nothing opens it, the entry is gone at t = 310 and the next widget starts from nothing.

### Where options come from

| Source | Used by |
|---|---|
| **Default Options** in Project Settings > Plugins > Modular Query | Every Query Definition that does not tick its own **Override Options**. |
| The **Options** of a Query Definition, when **Override Options** is ticked | That definition. |
| The **Options** pin of a Definition node, when its **Override Options** pin is ticked | That one node. |
| The **Options** pin of the raw **Observe Query** and **Fetch Query** nodes | That node, exactly as given. The project's Default Options are not applied. |

Each layer replaces the previous one as a whole. Values are never mixed field by field, so ticking Override Options means every value in that struct is used, including those left at their defaults. The values a new `Query Options` struct starts with are:

| Option | Default |
|---|---|
| Stale Time Seconds | 30 |
| Cache Time Seconds | 300 |
| Max Retries | 2 (maximum 10) |
| Retry Base Delay Seconds | 0.5 |
| Retry Max Delay Seconds | 30 |
| Timeout Seconds | 20 |
| Refetch On Observe | on |
| Keep Raw Body | off |

**Keep Raw Body** stores the response text exactly as it arrived, next to the parsed data, so that **Get Query Debug Info** can show it. It is a debugging aid and keeps a second copy of every response in memory.

## Loading versus fetching

Two separate facts describe a query:

- **Status** says whether there is data: `Pending` (no fetch has succeeded yet), `Success` (there is data, possibly stale) or `Error` (the fetch failed and there is nothing to fall back on).
- **Fetch Status** says what the network is doing: `Idle`, `Fetching` (a request is on its way, or a token is being refreshed), or `Paused` (the last attempt failed and the query is waiting before it retries).

| Status | Fetch Status | What it means |
|---|---|---|
| Pending | Fetching | First load. Show a spinner. |
| Pending | Paused | First load failed and an automatic retry is waiting. |
| Success | Idle | Data on screen, nothing running. |
| Success | Fetching | Data on screen, refreshing in the background. |
| Success | Idle, with an error | A refresh failed. The old data is kept. |
| Error | Idle | The fetch failed for good and there is nothing to show. |
| Error | Fetching or Paused | Trying again after a failed first load, still with nothing to show. Show a spinner. The earlier error is still on the state. |

Nodes that read a state:

| Node | True when |
|---|---|
| **Is Loading** | There is no data and a fetch is under way. That is the first load, and also a later attempt at a query that still has nothing: after a failed first load, a retry button or a screen opened again. Waiting out the pause before an automatic retry counts as under way. Use it for a full-screen spinner. |
| **Is Fetching** | A request is under way or waiting to retry, including a background refresh of data that is already on screen. |
| **Has Data** | There is data, new or old. |
| **Is Stale** | The data is older than Stale Time Seconds, was invalidated, or does not exist yet. |
| **Is Error** | The latest fetch failed. |

A failed refresh never destroys good data. The status stays `Success`, the data stays in the state, and the failure appears in **Is Error** and **Get Query Error** next to it. Check **Has Data** before you clear the screen.

An error stays on the query until a fetch succeeds. It is not cleared when a new fetch or a retry starts, so **Is Error** can be true while **Is Fetching** is also true.

The three output pins of an Observe node do not report the start of a background refresh. If you need a "refreshing" indicator, read a state with **Get Query State** and check **Is Fetching**, for example from a timer. For "updated N seconds ago" text, use **Get Data Age Seconds**, which returns `-1` when there is no data. To find out why a query does or does not refetch, **Get Query Debug Info** reports how many nodes observe it, whether a request is really under way, when it will be retried or dropped, the last URL it fetched and the size of its data. It is a development aid that measures the data by writing it out as text each time, so do not call it every frame.

## What observers are guaranteed

- Every node gets one state immediately when it starts observing, so a widget can paint from the cache straight away.
- A state is a copy. It never changes after you receive it. The next update arrives as a new state.
- Nodes are guaranteed to end up with the **latest** state, not to see every state on the way there. If a node reacts to an update by changing the query (a refetch, an invalidation, a removal), the nodes that had not yet been told about the first state are told about the newer one only. A node can therefore miss, for example, the failure of a fetch that another node restarted on the spot.
- Within one update the pins fire in the order **On Loading**, **On Data**, **On Error**.
- A subscription ends when the object that owns the node is destroyed, or when **Stop Observing** is called on its handle. A widget that is removed from the screen but not yet garbage collected still receives updates until then.

## Deduplication

There is at most one request in flight per key.

- When a node starts observing a query that is already being fetched, it joins that request and receives its result. This applies to **Observe Query** and to **Fetch Query** with GET or HEAD.
- **Invalidate Query** on an observed query cancels the request that is under way and sends a new one, so the data that arrives always comes from a request made after the invalidation. The exception is a request that was sent in the same frame: it is taken to be current and is left alone. This is also why several invalidations in one frame send one request.
- **Refetch Query** returns false when a request for that key is already under way.
- A node that starts observing while the query is waiting to retry does not shorten the wait.
- Deduplication is by key, not by URL. Two keys fetching the same URL send two requests.

## Retry and backoff

The plugin retries failed requests automatically, with rules that are the same for every node:

- **Only GET and HEAD are retried.** A POST that timed out may already have been processed by the server, so its first failure is final whatever **Max Retries** is set to. A request with no verb counts as GET.
- **Only transient failures are retried:**

  | Failure | Retried |
  |---|---|
  | `Timeout` | Yes |
  | `Connection Failed` | Yes |
  | `Http Status` 408, 429 and 500 to 599 | Yes |
  | `Http Status` of any other code (400, 401, 403, 404 and so on) | No |
  | `Parse Failed`, `Invalid Request`, `Cancelled`, `Aborted` | No |

- **Max Retries** counts the attempts after the first. The default of 2 means up to three requests. The limit is 10.
- **The delay** before the first retry is **Retry Base Delay Seconds**. Each further retry waits twice as long as the one before, varied at random by up to a quarter, and never longer than **Retry Max Delay Seconds**. With the defaults the waits are about 0.5 seconds and 1 second.
- **Timeout Seconds** applies to each attempt on its own, not to the whole sequence.
- While a retry waits, Fetch Status is `Paused`, **Is Fetching** is true, and the state's **Failed Attempts** counts the failures so far. The observer's error pin does not fire until the last attempt has failed.
- A request built from a Query Definition is built again before each retry, with the auth token set at that moment. A token replaced during the wait is the one the retry carries, and if the token has been cleared by then the retry fails with `Invalid Request` and nothing is sent. A plain **Observe Query** or **Fetch Query** node sends the same headers every time.

### Retry-After

When a retryable HTTP error (408, 429 or 5xx) carries a `Retry-After` header, the plugin reads it, as a number of seconds or as an HTTP date, and uses it instead of the computed delay:

- If the requested delay is **at most** Retry Max Delay Seconds, the plugin waits exactly that long.
- If it is **more**, the plugin does not wait. The fetch ends at once with the error, so a query is never left "fetching" for minutes because of a header. The requested delay stays on the error as **Retry After Seconds**, which you can read by breaking the `Query Error` struct. It is negative when the server did not say. A game can use it to show "try again in 90 seconds".
- The header is ignored on errors that are not retryable.

A 401 is handled separately; see [Authentication](/docs/query/authentication/).

## GET and HEAD versus other verbs

| | GET and HEAD | Any other method (POST, PUT, PATCH, DELETE, OPTIONS) |
|---|---|---|
| **Fetch Query** and the cache | A cached read. Fresh data is returned without a request, and data that has aged or been invalidated is fetched again first. Calls for the same key share one request. | A plain call. It always sends its own request and neither reads nor writes the cache entry for its key. The key only labels the result. Running the node twice sends two requests. |
| Automatic retry | Yes, as above. | Never. |
| Invalidate, Refetch, Remove, Clear, Cancel | They apply. | They do not touch a call in progress, so an invalidation never sends a POST again. |
| Request body | Not sent. The plugin drops it and logs a warning once, because the engine's HTTP layer would otherwise reject the request. | Sent as UTF-8 by POST, PUT, PATCH and DELETE. OPTIONS sends no body. If no `Content-Type` is set, `application/json` is used. |
| Owner destroyed before the answer | The request still finishes and the data goes into the cache. Nobody is told. | The request still finishes (a POST that saves the game still reaches the server). Nobody is told. |

**Method names.** The method is read ignoring upper and lower case and the spaces around it, and an empty method means GET, so ` get` is a GET. The methods the plugin sends are GET, HEAD, POST, PUT, PATCH, DELETE and OPTIONS. Anything else, such as `GETT`, is refused with an `Invalid Request` error and nothing is sent. On a Query Definition, validation reports it as an error while you author it.

**Observe Query** does not treat other methods specially. It stays a normal cached query: every refetch sends the request again, body included, and it is still never retried automatically. Use it with a method other than GET only for read-style endpoints that need one, such as a search that takes a body.

A successful response with an empty or whitespace-only body is not an error. Its data is JSON `null`, and **Has Data** is true. This is what a DELETE usually answers.

## What the cache nodes do to queries that are on screen

| Node | Queries nothing observes | Queries a node is observing |
|---|---|---|
| **Invalidate Query** (a key, `Prefix` or `Exact`) | Marked stale. They are fetched again the next time something asks, even if Refetch On Observe is off. | Fetched again at once. They keep their data until the new data arrives. **On Data** fires then. |
| **Invalidate All Queries** | Same, for every query. | Same, for every query. Nothing is removed. |
| **Refetch Query** (an exact key) | Fetched now, if the key is in the cache. | Fetched now. Returns true if a request was started. |
| **Cancel Query Fetch** (an exact key) | Stops a request, a pending retry or a token refresh. The data is kept. | Same. The node stays subscribed but is not told: no pin fires for a cancellation. The one exception is **On Error**, which fires if the query is carrying an error at that moment. |
| **Remove Queries** (a key, `Prefix` or `Exact`) | Dropped from the cache. | **Not** dropped. Reset to loading and fetched again at once, so what is on screen gets **On Loading** and then **On Data** with the new data. |
| **Clear Query Cache** | Dropped. | Reset and fetched again, as above. |

Details that matter:

- Removing or clearing never leaves a widget silent. A query that something observes is reset and refetched instead of vanishing, because the node would never hear from it again.
- What the new request sends depends on the node. A Query Definition node builds it again with the auth token that is set at that moment, never the one the previous request was sent with. After **Clear Auth Token**, such a query fails with `Invalid Request` and nothing is sent. A **plain** **Observe Query** node has only the request it was given, so it sends exactly the headers on its **Headers** pin again, an `Authorization` header typed there included. Stop those nodes with **Stop Observing**, or destroy their widgets, before you clear the cache at logout. See [Authentication](/docs/query/authentication/).
- An owner that has already been destroyed does not count as observing.
- **Clear Query Cache** leaves non-GET **Fetch Query** calls that are in progress alone.
- A **Fetch Query** (GET or HEAD) that is waiting when you cancel ends there. It fires **Failed** with a `Cancelled` error when the query has no data yet (if the query's last fetch had already failed, **Failed** carries that earlier error instead), or **Completed** with the data it already had.
- Because observers are not told, a widget that showed a spinner on **On Loading** keeps showing it after a cancel: a query that had no data goes back to "not loading, no data" in silence. Read **Is Loading** or **Is Fetching** from **Get Query State** as well, or start the fetch again with **Refetch Query**.
- Never connect **Invalidate Query** or **Remove Queries** to the **On Error** pin of the query it affects. Against a server that keeps failing it would loop without end.

Use **Invalidate** when the data changed on the server and you want fresh data without a flicker. Use **Remove** or **Clear** when the data must go, as on logout.

## Errors

Every failure has a **Kind**. Branch on the kind and, for `Http Status`, on the status code. Do not branch on the message text, because its wording may change between versions.

| Kind | What it means | Typical cause | Retried |
|---|---|---|---|
| `None` | No error. | | |
| `Cancelled` | The request was cancelled before it finished. | **Cancel Query Fetch** stopped it and the query had no earlier data. | No |
| `Timeout` | No answer arrived within **Timeout Seconds**. | Slow or unresponsive server. | Yes (GET, HEAD) |
| `Connection Failed` | The server could not be reached. | No network, DNS failure, refused connection, TLS failure. A response the engine's HTTP layer refused as too large is also reported this way. | Yes (GET, HEAD) |
| `Http Status` | The server answered with a status outside 200 to 299. | **Get Error Status Code** has the code. `401` means the token was missing or rejected. | 408, 429 and 5xx |
| `Parse Failed` | The server answered successfully but the body was not valid JSON. | An HTML error page, a plain-text endpoint, a truncated body. An empty body is not this error. | No |
| `Aborted` | There was no Query Client to send the request with. | The node ran outside a running game, or while the game instance was shutting down. | No |
| `Invalid Request` | The request was wrong before it could be sent. | An empty key, an empty URL, an HTTP method that is not recognised, a placeholder with no value, a value that cannot be placed in the URL or a header, a header with a line break, a definition or table row that cannot be found, `{AuthToken}` with no token. **Get Error Message** says which. | No |

Reading an error:

- **Get Query Error** gives the `Query Error` from a state. **Get Error Kind**, **Get Error Status Code** and **Get Error Message** read it. The status code is only meaningful for `Http Status` and is `0` otherwise.
- An error and data can exist together. A refresh that fails keeps the data it could not replace.
- **Fetch Query** only reports a failure of its own request. A call answered from the cache gets **Completed**, even when an earlier, separate refetch of that query had failed and left its error on the query.
- A **Fetch Query** node that cannot start reports **Failed** one step later, after the node's own output pin has run, exactly as an answered call would. **Observe Query** nodes report a start-up problem at once, and may fire a pin before their own output pin does.
- For a non-2xx response the plugin gives you the status code and a message, not the body the server sent. If your API returns a JSON error document you cannot read it through the nodes.

## Lifecycle

- **One Query Client per game instance.** It is a Game Instance Subsystem, created automatically with the game instance, so there is nothing to set up. The cache lives as long as the game instance: it survives opening another level, and it is gone when the game ends. Nothing is written to disk.
- **Play In Editor.** When you stop a PIE session, every request in flight is cancelled, the cache and all subscriptions are discarded, and no callback fires. The next session starts with an empty cache and no auth token.
- **Outside a running game** there is no Query Client. **Observe Query** and **Fetch Query** report an `Aborted` error. The cache nodes log a warning and do nothing. **Get Query State** returns false without logging anything, because it is often bound to a widget and evaluated every frame.
- **The Query Workbench has its own connection.** It never uses the game's cache and cannot disturb it. See [Workbench](/docs/query/workbench/).
- **Tokens and caches belong to the game instance.** A token set with **Set Auth Token** lives in memory for that game instance only, and is released when the game instance shuts down.

## Where to go next

- [Quick Start](/docs/query/quick-start/) shows these ideas in a working graph.
- [Authentication](/docs/query/authentication/) covers `{AuthToken}`, login, logout and 401 handling.
- [Limitations](/docs/query/limitations/) lists what the plugin does not do.
- [Blueprint Nodes](/docs/query/blueprint-nodes/) documents every node and pin, [Query Definitions](/docs/query/query-definitions/) the endpoint assets, and [Project Settings](/docs/query/project-settings/) the project-wide defaults for the options above.
