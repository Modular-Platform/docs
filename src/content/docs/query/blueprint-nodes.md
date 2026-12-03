---
# Generated from Plugins/ModularQuery/Docs/Guide/Blueprint_Nodes.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Blueprint Nodes"
description: "This page is the reference for every Blueprint node that Modular Query adds, grouped by the category you find it under in the node menu."
---

This page is the reference for every Blueprint node that Modular Query adds, grouped by the category you find it under in the node menu. For each node it gives the exec pins, every input and output pin, and what happens when the node fails.

See also: [Concepts](/docs/query/concepts/), [Query Definitions](/docs/query/query-definitions/), [JSON Paths](/docs/query/json-paths/), [Project Settings](/docs/query/project-settings/), [Authentication](/docs/query/authentication/).

## Contents

- [Which node do I want](#which-node-do-i-want)
- [Conventions](#conventions)
- [Types used on pins](#types-used-on-pins)
- [Modular Query: Observe, Fetch and Stop Observing](#modular-query-observe-fetch-and-stop-observing)
- [Modular Query: Named Pins nodes](#modular-query-named-pins-nodes)
- [Modular Query | Keys](#modular-query--keys)
- [Modular Query | Cache](#modular-query--cache)
- [Modular Query | Params](#modular-query--params)
- [Modular Query | State](#modular-query--state)
- [Modular Query | Auth](#modular-query--auth)
- [Modular Query | Debug](#modular-query--debug)
- [Modular Query | JSON](#modular-query--json)
- [Modular Query | JSON | Path](#modular-query--json--path)
- [Coverage](#coverage)

## Which node do I want

**Observe or Fetch?**

| | Observe Query family | Fetch Query family |
|---|---|---|
| Use it for | Data a screen keeps showing: lists, HUD values, profile panels | Something that happens once: a login, a purchase, a save, a matchmaking call |
| How long it lives | Until the object that started it is destroyed, or until you call **Stop Observing** on its **Handle** | Until its single answer arrives |
| Output pins | **On Data**, **On Loading**, **On Error**, and a **Handle** | **Completed** and **Failed** |
| Pins that can fire more than once | Yes | No. Exactly one of **Completed** or **Failed** fires, once |
| Verbs | Any verb. The query is cached and refreshed like any other | **GET** and **HEAD** read through the cache. Every other verb is a one-off call that never touches the cache |

**Raw, Definition, Table Row or Named Pins?**

| Family | The request is described by | `{Placeholder}`s | Auth token (`{AuthToken}`) | Project Default Options | Base Url | Checked when the Blueprint compiles | Pick it when |
|---|---|---|---|---|---|---|---|
| **Observe Query**, **Fetch Query** (raw) | The pins on the node: **Url**, **Verb**, **Headers**, **Body**, **Content Type** | No. Braces are sent as typed | Not sent | Not applied. The **Options** pin is used exactly as given | Applied to a relative **Url** | No | You have one URL and nothing varies, or you are trying something out |
| **(Definition)** | A Query Definition asset | Yes, filled from a **Params** map | Yes | Applied unless **Override Options** is ticked | Applied | No | The same endpoint is used from several graphs, or the definition is chosen while the game runs |
| **(Table Row)** | One row of a DataTable of Query Definition Data | Yes, filled from a **Params** map | Yes | Applied unless **Override Options** is ticked | Applied | No. A missing row is reported on the error pin at runtime | Endpoints arrive in bulk, for example from a spreadsheet |
| **(Definition, Named Pins)**, **(Table Row, Named Pins)** | Same as the two rows above | Yes, one text pin per placeholder | Yes | Same as the plain twin | Same | Yes. See [Named Pins nodes](#modular-query-named-pins-nodes) | You want a typo in a placeholder name found at compile time and the endpoint is known in the editor |

At runtime a Named Pins node is its plain twin: same pins firing, same **Handle**, same cache. Only the plain `(Definition)` and `(Table Row)` nodes can be used when the definition or the row is chosen while the game runs.

## Conventions

**Names.** Node names in this page are the names shown in the node menu. Pin names are the names shown on the node: `bFound` appears as **Found**, `OutValue` as **Out Value**, `bOverrideOptions` as **Override Options**. A return value is **Return Value**.

**Exec pins.** Four shapes occur.

| Shape | Pins |
|---|---|
| Pure | No exec pins. The node can sit inside an expression and is evaluated again every time one of its outputs is read |
| Plain | One input exec pin, one output exec pin |
| True/False | One input exec pin and two output exec pins, **True** and **False**. The same result is also available on a bool data pin (**Found**) |
| Async | One input exec pin, an output exec pin that continues at once, and one extra output exec pin per event (**On Data**, **On Loading**, **On Error**, or **Completed**, **Failed**). Each event pin carries a **State** output |

**World Context.** Nodes that need the Query Client have a hidden World Context pin that is filled in with the object whose graph contains the node. The object must belong to a running game instance: an actor, component, widget or the game instance itself. Outside a running game (for example an Editor Utility Widget with no Play In Editor session) there is no Query Client.

**Failures never raise Blueprint runtime errors.** A node that cannot do its job reports the failure through a bool, an empty value or an error pin. How it says so in the log depends on the kind of node:

- A node with an exec pin logs a warning to the `LogModularQuery` category, naming itself. Each run of such a node is something a graph did on purpose.
- A pure node says nothing in the log and returns its "nothing" value, because it can be evaluated again for every pin that reads it and, bound to a widget, on every frame. Its return value is the signal to check. The two **Get Query Key** nodes are the exception: they write the reason to the log, but only the first time a given problem is seen.
- The JSON nodes do not log at all.

**Empty keys.** An empty Query Key is what an unconnected **Key** pin holds, and what **Get Query Key From Definition** returns when it fails. As a prefix it matches every cached query, so no node acts on one: **Invalidate Query**, **Refetch Query**, **Cancel Query Fetch** and **Remove Queries** log a warning and do nothing. To act on everything, use **Invalidate All Queries** or **Clear Query Cache**.

**HTTP methods.** The **Verb** of a node and the **Verb** of a Query Definition are read the same way: upper or lower case and spaces around the name do not matter, an empty verb means GET, and the recognised methods are GET, HEAD, POST, PUT, PATCH, DELETE and OPTIONS. Anything else (`GETT`, for instance) is refused: nothing is sent and the error pin fires with Error Kind **Invalid Request** and a message that quotes what was typed ("Unknown HTTP method 'GETT'." on the plain nodes). Only GET and HEAD are cached by Fetch Query and retried automatically; only POST, PUT, PATCH and DELETE send a body.

**Error messages.** The text of an error message can change between versions. Branch on **Get Error Kind** and **Get Error Status Code**, not on the message.

## Types used on pins

| Pin type | What it is |
|---|---|
| **Query Key** | An ordered list of text segments, most general first (`Inventory`, `123`). Segments are compared exactly, including upper and lower case. Nodes that use the same key share one cached result and one request. A key with no segments is empty. Build one with **Make Query Key** |
| **Query State** | A read-only snapshot of one query. Fields: **Key**, **Data** (JSON Value), **Status**, **Fetch Status**, **Error** (Query Error), **Is Stale**, **From Cache**, **Updated At**, **Failed Attempts**. It is a copy: it never changes after you receive it. Read it with the nodes in [State](#modular-query--state) or with a Break Query State node |
| **Query Error** | Why a fetch failed. Fields: **Kind** (error kind), **Http Status Code** (0 when no answer was received), **Message**, **Retry After Seconds** (the server's `Retry-After` header, negative when absent) |
| **Query Options** | How one query is cached, retried and timed out. Eight fields, listed in [Project Settings](/docs/query/project-settings/#query-options). The built-in defaults are Stale Time 30 s, Cache Time 300 s, Max Retries 2, Retry Base Delay 0.5 s, Retry Max Delay 30 s, Timeout 20 s, Refetch On Observe on, Keep Raw Body off |
| **Query Params** | A map of placeholder name (Name) to value (String). Build one with **Make Query Params** or **Set Query Param** |
| **Query Debug Info** | Cache bookkeeping for one query. Fields: **Key**, **Status**, **Fetch Status**, **Error**, **Observer Count**, **Has Active Request**, **Is Stale**, **Forced Stale**, **Has Data**, **Failed Attempts**, **Updated At**, **Evict At**, **Retry At**, **Last Url**, **Raw Body**, **Data Size Bytes** |
| **JSON Value** | One node of a parsed JSON document. Cheap to copy; copies share the document. A JSON Value that was never set, or that came from a lookup that found nothing, holds nothing: **Is Valid (JSON Value)** is false and its type is **None**. It cannot be saved in a SaveGame or replicated; convert it with **To JSON String** first. Two JSON Values are equal when they hold the same content, not only when they are the same node, so **Contains**, **Find**, **Add Unique** and **Remove Item** work on an array of them; see [JSON Paths](/docs/query/json-paths/#comparing-json-values) |
| **JSON Path** | A path such as `data.items[0].id`, prepared once. The only field is **Path String**, which is read-only in Blueprint. See [JSON Paths](/docs/query/json-paths/) |
| **Query Definition** | An asset (`UMQQueryDefinition`) describing one endpoint. See [Query Definitions](/docs/query/query-definitions/) |

| Enum | Values |
|---|---|
| Status (`EMQStatus`) | **Pending**: no fetch has succeeded yet and there is no data. **Success**: there is data, though it may be stale and a refresh of it may be running or may have failed. **Error**: the fetch failed and there is no data to fall back on |
| Fetch Status (`EMQFetchStatus`) | **Idle**: nothing in progress. **Fetching**: a request is on its way, or the auth token is being refreshed before the request is sent again. **Paused**: the last attempt failed and the query is waiting before it tries again |
| Error Kind (`EMQErrorKind`) | See the table below |
| Invalidate Mode (`EMQInvalidateMode`) | **Prefix**: the key and every key that starts with it. **Exact**: only the query with exactly this key |
| JSON Type (`EMQJsonType`) | **None**, **Null**, **Boolean**, **Number**, **String**, **Object**, **Array** |

| Error kind | Meaning | Retried automatically |
|---|---|---|
| **None** | No error | n/a |
| **Cancelled** | The request was cancelled before it finished. A **Fetch Query** node reports it on **Failed** when **Cancel Query Fetch** stopped the request it was waiting for and the query had nothing from an earlier fetch | No |
| **Timeout** | No answer within the query's Timeout Seconds. The limit applies to each attempt separately | Yes |
| **Connection Failed** | The server could not be reached: no network, a DNS failure, a refused connection or a TLS failure. A response larger than the engine allows is reported the same way | Yes |
| **Http Status** | The server answered with a status outside 200 to 299. **Http Status Code** holds the code; 401 means the auth token was missing or rejected | Only 408, 429 and 500 to 599 |
| **Parse Failed** | The server answered successfully but the body was not valid JSON. An empty or whitespace-only body is not this error: it is a success whose data is JSON null | No |
| **Aborted** | There was no Query Client to send the request with: the node ran outside a running game, or while the game instance was shutting down | No |
| **Invalid Request** | The request was wrong before it could be sent: a placeholder had no value, a value could not be used where it was placed, the query key or the URL is empty, the HTTP method is not one that is recognised, a header contains a line break, or the Query Definition or table row could not be found. The message says which | No |

Only a request whose verb is GET or HEAD is ever retried, up to **Max Retries** times after the first attempt, and never any other verb. The wait before the first retry is **Retry Base Delay Seconds**; each further retry waits twice as long as the one before, varied at random by up to a quarter, and never longer than **Retry Max Delay Seconds**. If the server sends a `Retry-After` header, that figure is the wait, unless it is larger than **Retry Max Delay Seconds**, in which case the fetch ends with the error and the requested delay stays on **Retry After Seconds**. A request that was made from a Query Definition is built again from the definition before every send, a retry included, so a retry carries the auth token that is current when it leaves, not the one that was current when the fetch began. A plain node's request is re-sent exactly as it was given.

## Modular Query: Observe, Fetch and Stop Observing

Category `Modular Query`. These are the async nodes. All of them need a Query Client.

### Observe Query

Async. Fetches a URL and keeps watching the result. The query is cached under **Key**: every node observing the same key shares one request and one copy of the data, and all of them hear when it changes after a refetch or an **Invalidate Query**. Data growing old does not start a request by itself: stale data is fetched again when a node next starts observing or fetching that key, or when it is invalidated.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | The cache key. Build it with **Make Query Key**. Must not be empty |
| **Url** | In | String | Where to send the request. Spaces and line breaks around it are dropped. A URL that starts with `http://` or `https://` (any letter case) is used as it is; anything else, including one that starts with `//` or with another scheme such as `ftp://`, is joined to the Base Url in Project Settings with exactly one slash between them. A **Url** that is empty, or only spaces, is left empty, not replaced by the Base Url |
| **Headers** | In | Map of String to String | Request headers, name to value, sent exactly as given, on the first fetch and on every refetch. Optional |
| **Options** | In | Query Options | Cache, retry and timeout settings for this node. The project's Default Options are **not** applied to this node |
| **Verb** | In | String | The HTTP method. Default `GET`. Case and spaces around it do not matter, and an empty value is treated as `GET`. Recognised: GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS. Only POST, PUT, PATCH and DELETE send the **Body** |
| **Body** | In | String | Text to send as the request body, encoded as UTF-8. Leave empty for GET |
| **Content Type** | In | String | Default `application/json`. Sent as the Content-Type header when there is a **Body**, this value is not empty, and **Headers** does not already contain a Content-Type (compared ignoring case). If no Content-Type results at all, or the one there is only spaces, a request with a body is sent as `application/json` |
| **Handle** | Out | Observe Query Handle | The running subscription. Keep it in a variable and call **Stop Observing** on it |
| **On Data** | Out exec | State output | See the firing rule below |
| **On Loading** | Out exec | State output | See the firing rule below |
| **On Error** | Out exec | State output | See the firing rule below |

What is sent: exactly what the pins say. The node does **not** fill in `{Placeholder}`s, does not send the auth token or any header from an auth provider, and does not recover from a rejected token. Use a Query Definition node for those.

**Every fetch re-sends the same headers.** Each fetch this node causes (the first, and every refetch after **Invalidate Query**, **Remove Queries** or **Clear Query Cache**) sends exactly the headers on its **Headers** pin. That includes an `Authorization` header typed there: **Set Auth Token** and **Clear Auth Token** do not change it. Before logging a player out, stop such a node with **Stop Observing** or destroy its widget; otherwise it goes on fetching with the previous player's header.

A body on a verb that cannot carry one (GET, HEAD, or any verb other than POST, PUT, PATCH, DELETE) is dropped together with its Content-Type header, and a warning is logged once per query.

Only a request with verb GET or HEAD is retried automatically. A POST observed with this node is cached under **Key** and is sent again when it is invalidated, or when a node next starts observing it with stale data, but never because a retry was due.

**When the node cannot work.**

| Situation | What happens |
|---|---|
| **Key** is empty | A warning is logged. **On Error** fires once with Error Kind **Invalid Request** ("Query key is empty."), then the node ends |
| There is no Query Client | A warning is logged. **On Error** fires once with Error Kind **Aborted**, then the node ends |
| **Url** is empty or only spaces | The node is not stopped. **On Loading** fires, then **On Error** with Error Kind **Invalid Request** ("Request URL is empty; nothing was sent."). The node keeps observing |
| **Verb** is not a recognised method | The node is not stopped. **On Loading** fires, then **On Error** with Error Kind **Invalid Request** ("Unknown HTTP method '...'."), quoting the verb as typed. Nothing is sent. The node keeps observing |
| The request fails | **On Error** fires after the automatic retries are used up. See [Error kinds](#types-used-on-pins) |

### Observe Query (Definition)

Async. The same as **Observe Query**, with the request described by a Query Definition asset. The definition supplies the URL, verb, headers, body, cache key and cache settings; the node supplies only the values for its `{Placeholder}`s.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Definition** | In | Query Definition | The asset to observe |
| **Params** | In | Query Params | A value for every `{Placeholder}` the definition uses. Build it with **Make Query Params** or **Set Query Param**. `{AuthToken}` is not supplied here; the auth provider fills it in |
| **Options** | In | Query Options | Cache, retry and timeout settings for this node alone. Ignored unless **Override Options** is ticked |
| **Override Options** | In | Boolean | Default false. Use **Options** as a whole instead of the definition's own settings (and the project's Default Options) |
| **Handle** | Out | Observe Query Handle (Definition or Table Row) | The running subscription |
| **On Data**, **On Loading**, **On Error** | Out exec | State output | Same firing rule as **Observe Query** |

**When the node cannot work.** **On Error** fires once and the node ends in each of these cases. They are reported at the moment the node runs, so **On Error** can fire before the node's own output pin does, exactly as a cache hit would have fired **On Data** that early.

- **Definition** is empty. Error Kind **Invalid Request**, message "Observe Query (Definition): the Definition pin is empty, so there is nothing to request."
- A `{Placeholder}` has no value in **Params**, or a value cannot be used where it was placed (an empty value in the path of the URL, a value that is `.` or `..` in the path of the URL, a line break in a header value). Error Kind **Invalid Request**; the message names the placeholder and the field.
- The definition itself cannot produce a request: its **Verb** is not a recognised method, or its **Url Template** is empty or resolves to nothing. Error Kind **Invalid Request**.
- The definition produces an empty query key. Error Kind **Invalid Request**, "Query key is empty."
- There is no Query Client. Error Kind **Aborted**.

**A missing auth token does not end the node.** If the definition uses `{AuthToken}` and no token is set when the node starts, nothing is sent and **On Error** fires with Error Kind **Invalid Request** ("... uses {AuthToken} and no auth token is set, so the request was not sent. Set one with Set Auth Token once the player has logged in."), but the node stays subscribed. A screen is usually opened before the player has logged in, and a node that gave up there would stay dead after the login. The sequence on the pins is **On Loading**, then **On Error**. After **Set Auth Token**, the next fetch of the query (**Invalidate Query** or **Refetch Query** starts one) is sent with the token, and **On Data** fires on this same node. If the query is already cached and fresh when the node starts there is nothing to fetch and nothing to report.

**Every request is built afresh.** Immediately before every request is sent (the first fetch, each refetch after an **Invalidate Query**, a **Refetch Query**, another node finding the data stale, or **Clear Query Cache**, and each automatic retry) the request is built again from the definition, with the auth token of that moment. A token changed with **Set Auth Token** is used from the next request on, without running this node again. If a later request cannot be built (the token was cleared and the definition uses `{AuthToken}`, or the definition was deleted), that fetch sends nothing and **On Error** fires with an Invalid Request error; the node keeps observing.

**Params and Named Pins.** Use this node when the definition is chosen while the game runs, or when the values already arrive as a Query Params map. The [Named Pins](#modular-query-named-pins-nodes) version gives every placeholder a pin of its own.

### Observe Query (Table Row)

Async. The same as **Observe Query (Definition)**, with the endpoint taken from one row of a DataTable whose row type is Query Definition Data.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Data Table** | In | Data Table | A Data Table whose row type is Query Definition Data |
| **Row Name** | In | Name | The row that describes the endpoint. With a table selected on **Data Table**, the pin offers a dropdown of its rows. A name that is not in the table shows as a blank entry in that list; the node then sends nothing and **On Error** fires when it runs |
| **Params**, **Options**, **Override Options** | In | as above | As on **Observe Query (Definition)** |
| **Handle** | Out | Observe Query Handle (Definition or Table Row) | The same handle type as the Definition node |
| **On Data**, **On Loading**, **On Error** | Out exec | State output | Same firing rule |

**When the node cannot work.** All the cases of **Observe Query (Definition)** (a missing auth token included), plus these, each reported once on **On Error** with Error Kind **Invalid Request** before the node ends:

- No table is given ("the Data Table pin is empty"), or no row name is given for the table.
- The row is not in the table. The message says: "Row names have no redirectors - a renamed or deleted row breaks every reference to it silently."
- The table's row type is not Query Definition Data (or a struct derived from it). The message names the table and the row type it found.

Rows have no redirectors: renaming or deleting a row breaks every node that names it, and nothing warns you. Use Query Definition assets for endpoints wired up by hand, and table rows for endpoints imported in bulk.

### Stop Observing

Plain exec. A function of the **Handle** object, so it appears as a call with a **Target** pin of type Observe Query Handle (or Observe Query Handle (Definition or Table Row)). The two handle types each have a **Stop Observing** function with the same behaviour.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Target** | In | Handle | The **Handle** output of an Observe node |

Ends the subscription. After it returns, none of the node's pins fires again, not even for a request that is already on its way, and not even for the remaining pins of an update that is being delivered at that moment. The query is no longer kept in the cache on this node's account (it is dropped after its Cache Time if nothing else observes it). The node also lets go of the last data it was given, so keeping the **Handle** in a variable does not keep a response in memory. Other nodes observing the same query are not affected. To observe again, run the Observe node again.

**On failure:** none. Calling it a second time, or after the node has already ended, does nothing. Calling it from the very first **On Loading** or **On Data** of the node (which runs before the node has finished starting) works.

### How Observe nodes decide which pin fires

This rule is the same for **Observe Query**, **Observe Query (Definition)**, **Observe Query (Table Row)** and the Named Pins nodes. After every update to the query the node compares the new state with the last state it saw and decides, for each of the three pins independently, whether to fire. More than one pin can fire for one update. When more than one does, they fire in the order **On Loading**, **On Data**, **On Error**.

| Pin | Fires when |
|---|---|
| **On Loading** | The state is loading (it has **no data** and **Fetch Status** is Fetching or Paused) and the last state the node saw was not. This is the moment to show a spinner. It fires for the first load and equally for every later attempt at a query that still has nothing: an **Invalidate Query** or **Refetch Query** after a load that failed, or a node that starts observing such a query and so causes it to be tried again. It does not fire a second time for the automatic retries inside one fetch, because the state stays loading while the query waits between attempts. It does not fire when the query has data, however stale: that is a background refresh, and the screen already has something on it |
| **On Data** | The state has data, and either **Updated At** is later than in the last state the node saw, or the last state had no data. **Updated At** moves only when data is written, so an update that merely reports "now fetching" does not fire it. A successful refetch fires it even when the new data equals the old |
| **On Error** | A fetch has just ended in failure: the state has an error, **Fetch Status** is Idle, and **Fetch Status** was Fetching or Paused in the last state the node saw. This is deliberately once per failed fetch, not once per error: a query that keeps failing every time it is fetched fires **On Error** every time. It also fires for the node's very first state if that state is idle with an error. It does **not** fire for a first state that shows a fetch under way, even though that state still carries the error of the fetch before it: a node that arrives on a failed query and so causes it to be fetched again hears **On Loading**, and how that fetch ends is reported when it ends |

What this means in practice:

- **The first state is delivered while the node starts.** The node registers with the Query Client, which delivers the current state straight away, before the node's own output exec pin continues. A query that is already cached fires **On Data** at once. If that data is stale and **Refetch On Observe** is on, the stale data is delivered first, with **Fetch Status** Fetching, and **On Data** fires again when the fresh data arrives. A query that is not cached, or that has no data because its last fetch failed, is fetched and fires **On Loading**. The **Handle** output is valid in these first pins; a variable that you assign from it after the node is not yet set when they run.
- **A refetch that fails while data is available fires only On Error.** The data stays on **State**: check **Has Data** before you clear the screen.
- **A retry after a failure with no data fires On Loading again.** A query whose first load failed has nothing to show, so **Is Loading** is true again as soon as a retry started with **Invalidate Query**, **Refetch Query** or a new observer gets under way, and a spinner wired to **On Loading** comes back. **Remove Queries** and **Clear Query Cache** reset the query to Pending and fire it too.
- **Retries inside one fetch are quiet.** While the plugin waits to retry a failed GET (**Fetch Status** Paused) no pin fires. **On Error** fires once the last retry has failed.
- **Cancelling is silent.** **Cancel Query Fetch** fires no pin on an Observe node. The one exception: if the query carries an error at that moment (from an earlier fetch that failed, or from an attempt of this one that was waiting to be retried), **On Error** fires with that error. A query that had no data goes back to "not loading, no data" without a word, so a widget that showed a spinner on **On Loading** would show it for ever. Such a widget should also read **Is Loading** or **Is Fetching** from **Get Query State**, or the graph should start the fetch again with **Refetch Query**.
- **The latest state wins.** If a graph reacts to a pin by changing the same query again (invalidating it, refetching it, writing data to it), nodes that had not yet been told about the earlier state are told about the newer one only.
- **Data growing old fetches nothing.** Time alone starts no request. Stale data is fetched again when a node next starts observing or fetching that query, or when the query is invalidated.

### How a node ends

An Observe node ends in one of three ways, and then releases itself.

1. The object that started it (the object whose graph contains the node) is destroyed. The Query Client notices the dead owner on its next update or tick and drops the subscription. No pin fires.
2. **Stop Observing** is called on its **Handle**.
3. The node was misconfigured (the cases above that fire **On Error** "once, and the node ends").

### Fetch Query

Async. Sends one request and fires **Completed** or **Failed**, once, when the answer is in.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | For GET and HEAD, the cache key the result is stored under. For other verbs it only labels the result. Must not be empty |
| **Url**, **Headers**, **Options**, **Verb**, **Body**, **Content Type** | In | as on **Observe Query** | Same meaning, same defaults. **Verb** may be GET, HEAD, POST, PUT, PATCH, DELETE or OPTIONS |
| **Completed** | Out exec | State output | The node has data to hand over. **State** holds the data |
| **Failed** | Out exec | State output | The node's own request failed, could not be sent, or was cancelled before there was data. **State**'s Error holds the reason |

There is no **Handle**: a fetch ends by itself.

**The verb decides how the cache is involved.**

| Verb | Behaviour |
|---|---|
| GET, HEAD (and an empty verb) | Read through the cache. Data cached under **Key** that is still fresh is returned without a request (**From Cache** is true on **State**). Data that has aged past its Stale Time, or has been invalidated, is fetched again first, **whatever Refetch On Observe says**: that option only concerns nodes that observe, and a Fetch Query asks for current data. Nodes asking for the same key at the same time share one request. A failure is retried as **Options** say |
| Every other verb | A one-off call. It always sends its own request, is never retried automatically, and neither reads nor writes the cache entry for **Key**. Running a POST node twice sends two POSTs. **Invalidate Query**, **Refetch Query**, **Remove Queries** and **Clear Query Cache** never touch a call in progress, and **Cancel Query Fetch** on the caller's key does not reach it. There is no Blueprint node that writes data into the cache; C++ has `SetQueryData` |

Like **Observe Query**, the plain node sends exactly what its pins say: no placeholders, no auth token, no recovery from a rejected token.

**Which pin fires.** Exactly one of the two, once, then the node releases itself:

| Result | Pin |
|---|---|
| The node has data to hand over: its own request succeeded, or the data was served from the cache without a request | **Completed** |
| The node's own request failed after any retries, could not be sent, or was cancelled before there was data to hand over | **Failed** |

- **Completed means "has data", not "the query is healthy".** A cache hit is **Completed** even if an earlier, separate refetch of that query had failed: that failure was reported to whoever asked for that fetch, and **State** carries no error. A request that fails over data the query already had fires **Failed**, with the error, and **State** still carries the earlier data.
- A successful answer with an empty body gives data that is JSON null and fires **Completed**.
- **When it fires.** The answer always arrives later, after the node's own output exec pin has run, even when it comes from the cache. That includes a node that could not start: an empty **Key** (a warning is logged; Error Kind **Invalid Request**, "Query key is empty."), no Query Client (Error Kind **Aborted**), a **Url** that is empty or only spaces (Error Kind **Invalid Request**, "Request URL is empty; nothing was sent."), and a **Verb** that is not recognised (Error Kind **Invalid Request**, "Unknown HTTP method '...'."). Each fires **Failed** one step later, after the output pin, never from inside the call that started the node, so a graph does not run in a different order when the node is misconfigured. The usual graph, "Fetch, then show a spinner; hide the spinner on Completed and on Failed", works whether or not the request was valid.
- **Cancelled.** If **Cancel Query Fetch** is called for the key while a GET or HEAD node is waiting, the node ends there. If the query had no result from any earlier fetch, **Failed** fires with Error Kind **Cancelled**. If the query already had data, **Completed** fires with that data. If an earlier fetch of the same key had failed and left no data, the earlier error is what **Failed** reports (this follows from reading the implementation; it is untested). A node with any other verb is not reached by cancelling the key.
- **Replaced transport.** A GET or HEAD node that is waiting when the Query Client's transport is replaced (a C++ test setup) also ends as **Cancelled**.
- **Owner destroyed.** If the object that started the node is destroyed before the answer arrives, neither pin fires. The request is not cancelled: a POST sent as its actor is destroyed still reaches the server, and there is nobody left to be told how it went.

### Fetch Query (Definition)

Async. The same as **Fetch Query**, with the request described by a Query Definition asset.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Definition**, **Params**, **Options**, **Override Options** | In | as on **Observe Query (Definition)** | Same meaning |
| **Completed**, **Failed** | Out exec | State output | As on **Fetch Query** |

A GET or HEAD definition is answered from the cache while its data is still fresh, and fetched again when it is aged or invalidated. Any other verb is always sent and is never retried automatically, under a private key that cancelling the caller's key does not reach.

**Failed also covers the node being unable to start.** It fires one step later, after the node's own output pin, like every other answer, never before it. The causes: **Definition** empty; a `{Placeholder}` with no value in **Params**; a value that cannot be used where it was placed; a **Verb** that is not a recognised method, or a **Url Template** that is empty or resolves to nothing; an empty query key; the definition uses `{AuthToken}` and no auth token is set; no Query Client. The messages are the same as for **Observe Query (Definition)**. The missing token is the difference between the two families: an Observe node waits for one, because a subscription has a later fetch to send it with, while a one-shot fetch has not, so for a Fetch node it fails like any other missing value.

The cancel, owner-destroyed and **Failed**-versus-**Completed** rules are those of **Fetch Query**.

### Fetch Query (Table Row)

Async. The same as **Fetch Query (Definition)**, with the endpoint taken from one row of a Data Table.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Data Table**, **Row Name**, **Params**, **Options**, **Override Options** | In | as on **Observe Query (Table Row)** | Same meaning. A **Row Name** that is not in the table shows as a blank entry in the dropdown, and **Failed** fires when the node runs |
| **Completed**, **Failed** | Out exec | State output | As on **Fetch Query** |

**Failed** also covers a row that is not in the table, a table whose row type is not Query Definition Data, and no table or row given. Rows have no redirectors; see **Observe Query (Table Row)**.

## Modular Query: Named Pins nodes

Category `Modular Query`. Four nodes, found by searching for the names below or for `named pins`:

| Node | Runtime twin |
|---|---|
| **Observe Query (Definition, Named Pins)** | **Observe Query (Definition)** |
| **Observe Query (Table Row, Named Pins)** | **Observe Query (Table Row)** |
| **Fetch Query (Definition, Named Pins)** | **Fetch Query (Definition)** |
| **Fetch Query (Table Row, Named Pins)** | **Fetch Query (Table Row)** |

The plain `(Definition)` nodes take their values as a Query Params map, so each placeholder's name is typed as text and nothing checks it: a typo is found at runtime. A Named Pins node reads the selected definition in the editor and grows one text pin per placeholder instead. You see what the endpoint needs without opening the asset, and a node whose pins no longer match its definition fails to compile rather than failing in front of a player.

The node compiles into its runtime twin: the pins that fire, the **Handle**, the timing of the pins (an Observe node's pins can fire before its output pin; a Fetch node's never do) and the cache are identical, including a missing auth token (an Observe node reports it on **On Error** and stays subscribed; a Fetch node fires **Failed**). Nothing in a packaged game depends on the editor module.

**Title.** In the node menu and while nothing is selected the title is the name above. Once a definition is selected the title shows the selection: `Observe Query (MQ_GetInventory)` for an asset, `Fetch Query (MyTable.GetInventory)` for a row.

### The two shapes

A node is always in one of two shapes, decided by its endpoint pins alone (**Definition**, or **Data Table** and **Row Name**).

| Shape | When | What the node shows |
|---|---|---|
| **Literal** | Nothing is wired into the endpoint pins | One text pin per placeholder of the selected definition, in order of first appearance across the URL, the header values, the body and the key. The **Params** pin is hidden |
| **Wired** | A wire feeds at least one endpoint pin | No named pins, because the endpoint is chosen while the game runs and cannot be known in the editor. The **Params** pin is shown, as on the plain node |

Changing the selection, or connecting or disconnecting a wire to an endpoint pin, replaces the named pins and nothing else. Connecting a wire also clears the asset (or table and row) typed into that pin - the editor does this for every pin, so a wired pin holds no stale value - so after you disconnect it, pick the definition again to get its named pins back. Details:

- **Pin names and types.** A named pin is a String pin whose name is the placeholder's name as written in the definition. Numbers must be converted to text. An unconnected named pin supplies an empty string; that is a value, not a missing one, so it is refused only where an empty value cannot be used (the path of the URL).
- **`{AuthToken}` never gets a pin.** The auth provider fills it in when the request is sent. A pin for it would invite pasting a live credential into a graph.
- **A placeholder named like any of the node's own pins gets no pin.** The names on a node are one namespace, whichever side a pin is on, so this covers the outputs as well as the inputs. For example `State`, `OnData`, `OnLoading`, `OnError`, `Completed`, `Failed`, `then` and `AsyncTaskProxy` (the **Handle**), besides `Definition`, `DataTable`, `RowName`, `Params`, `Options`, `bOverrideOptions`, `WorldContextObject` and `Execute`. Names are compared ignoring case. Such a placeholder is a compile error; see below.
- **A Params pin that has a wire in it is never hidden** out from under the wire. If the node goes back to the Literal shape while **Params** is connected, the pin stays until it is disconnected, and the named pins are applied on top of the map it carries. A named pin wins over an entry of the same name in the map.
- **Params cannot be split into its members** on these nodes. Wire a **Make Query Params** node into it instead.
- **Hidden pins take no wire.** The world-context pin and a hidden **Params** pin cannot be connected to.
- **Other pins** are those of the plain twin: **Options**, **Override Options**, and the outputs (**On Data**, **On Loading**, **On Error** and **Handle** on the Observe nodes; **Completed** and **Failed** on the Fetch nodes). On the Table Row nodes the **Row Name** pin lists the selected table's rows.

### What a saved node remembers

The names of a node's named pins are saved with it, and loading the Blueprint lays the node out from that list, not from the definition as it reads today. That is what lets a compile notice that the definition has been edited since: the pins the graph was written against are still there to compare. Loading is not refreshing. A definition whose placeholders were edited after the node was placed therefore makes the Blueprint fail to compile (and fail to cook), with a message that lists the parameters added and removed, until you right-click the node and choose **Refresh Node**. Refresh Node is the way to say "take the new placeholders". A value wired into a pin whose placeholder was removed is not silently dropped on a reload.

### Compile-time checks

These run whenever the Blueprint is compiled, and only in the Literal shape. In the Wired shape there is nothing to check against.

**A node that nothing leads into reports nothing.** The checks see every node, including half a graph or a node parked for later. A message is kept against its node and shown only if the node is still there once everything unreachable has been pruned, so such a node neither stops the Blueprint from compiling nor fills the log with warnings.

| Severity | Condition | What to do |
|---|---|---|
| Warning | No definition is selected and nothing is connected to **Definition**, or (Table Row) no table is selected, or a table is selected but no row. The warning says the node "will send nothing and fire" its error pin ("On Error" on Observe, "Failed" on Fetch) every time it runs | Select a definition or a row, or remove the node |
| Warning | The selection cannot be read: the row is not in its table (the **Row Name** dropdown shows a blank entry), or the table is not a table of Query Definitions. The warning carries the same message the error pin would | Fix the row name, or choose a table whose row type is Query Definition Data |
| Error | The definition uses a placeholder that cannot have a pin because the node already has a pin of that name (the list above). The message says the placeholder "cannot be given a pin" and points to the plain node: use the plain `Observe Query (Definition)` node (or the one for rows, or for Fetch) for this endpoint and supply the value through its Params map, or rename the placeholder in the definition | Use the plain node, or rename the placeholder |
| Error | The node no longer matches its definition: placeholders were added or removed after the node's pins were built. The message lists them ("added: {X}; removed: {Y}") | Right-click the node and choose **Refresh Node** |

The same reserved names make the definition itself fail validation; see [Query Definitions](/docs/query/query-definitions/#validation).

### When to prefer the plain nodes

- The definition or the row is chosen while the game runs (wired into the node).
- The values already arrive as a Query Params map.
- A placeholder in the definition has the name of one of the node's own pins.
- You do not want the Blueprint to stop compiling when someone edits the definition's placeholders.

Prefer a Named Pins node when the endpoint is known in the editor and you want placeholder mistakes caught at compile time. For rows, a Named Pins node at least warns about a missing row when the Blueprint is compiled, which the plain Table Row node cannot.

## Modular Query | Keys

All six nodes are pure. They build or read a Query Key, and fail only in the ways stated.

### Make Query Key

Pure.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Root** | In | String | The first, most general segment, for example `Inventory` |
| **Segments** | In | Array of String | Further segments in order, for example a player id. May be left unconnected |
| **Return Value** | Out | Query Key | The key |

`Root` = `Inventory` with `Segments` = [`123`] gives the key `Inventory`, `123`. Put the general part first and the specific part last, so that invalidating `Inventory` also covers every key that starts with it. An empty **Root** adds no segment (the **Segments** are still used), so a node with nothing filled in gives an empty key, which every other node refuses. This node is also the Make node for the Query Key struct.

### Make Query Key From Segment

Pure.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Segment** | In | String | The key's only segment, exactly as given |
| **Return Value** | Out | Query Key | The key |

`Inventory/123` is one segment that contains a slash, not two segments. An empty **Segment** gives an empty key. Use **Make Query Key** for a key with several segments.

### Query Key To String

Pure.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | The key |
| **Return Value** | Out | String | The segments joined with slashes: `Inventory/123` |

For logs and debugging. A slash inside a segment is written `%2F` and a percent sign `%25`, so two different keys never give the same text. A key whose only segment is empty prints `%(empty segment)`; the empty key prints as an empty string. No node turns this text back into a key.

### Append Query Key Segment

Pure.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | The key to extend |
| **Segment** | In | String | The segment to add, exactly as given. An empty text adds an empty segment |
| **Return Value** | Out | Query Key | A copy of **Key** with one more segment at the end. The key passed in is not changed |

### Get Query Key From Definition

Pure, with a bool result.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Definition** | In | Query Definition | The asset |
| **Params** | In | Query Params | Values for the placeholders the definition's Query Key Template uses |
| **Out Key** | Out | Query Key | The key its Observe and Fetch nodes use. Empty when the return value is false |
| **Return Value** | Out | Boolean | True when the key could be built |

Use it to read, refetch or remove exactly that query. Only the placeholders of the **Query Key Template** are needed; the URL's and the body's are not.

**On failure:** returns false and an empty key when **Definition** is not set, a placeholder used by the key has no value, or the key template is empty. The return value is the only sign of failure a graph gets: this is a pure node, run again for every pin that reads it, so the reason is written to the log only the first time a given problem is seen. The cache nodes do nothing with an empty key, so a failure here cannot wipe the cache by accident. To invalidate, **Invalidate Query Definition** does both steps in one node.

### Get Query Key From Table Row

Pure, with a bool result. The same as **Get Query Key From Definition** for a definition stored as a DataTable row.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Data Table** | In | Data Table | A Data Table whose row type is Query Definition Data |
| **Row Name** | In | Name | The row that describes the endpoint |
| **Params** | In | Query Params | Values for the placeholders the row's Query Key Template uses |
| **Out Key** | Out | Query Key | The key. Empty when the return value is false |
| **Return Value** | Out | Boolean | True when the key could be built |

**On failure:** returns false and an empty key when the table is not set, is not a table of Query Definitions, has no row of that name, or a placeholder used by the row's key has no value. As on **Get Query Key From Definition**, the reason is logged once per distinct problem, and the return value is what to check.

## Modular Query | Cache

Eight nodes. All take a hidden World Context and need a Query Client; without one they log "no Query Client available" and do nothing. Each has an exec pin, so each logs its warnings every time it runs.

### Invalidate Query

Plain.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | The key, or the beginning of the keys, to invalidate |
| **Mode** | In | Invalidate Mode | **Prefix** (default): every key that starts with **Key**. **Exact**: that one key only |

Marks cached queries as out of date. This is the usual step after changing something on the server.

- A query that a node is observing is fetched again at once. It keeps the data it has until the new data arrives, then **On Data** fires. If a request for it was already under way, that request is cancelled and a new one is sent with a fresh retry budget, so the next data comes from a request made after the invalidation.
- The one exception: a request that was itself sent earlier in the same frame is left running, and its answer counts. Invalidating the same query several times in one frame therefore sends one request, not several.
- A query nothing is observing is only marked stale. It is fetched again the next time something observes it, even if **Refetch On Observe** is off.
- A one-off call in progress (a Fetch Query with a verb other than GET or HEAD) is never touched.
- A node whose owner has already been destroyed does not count as observing.

**On failure:** an empty **Key** logs a warning and does nothing. Do not wire this node to the **On Error** pin of the same query: against a server that keeps failing it would fetch, fail and invalidate again without end.

### Invalidate All Queries

Plain. No pins other than exec.

Marks every cached query as out of date. Queries that nodes are observing are fetched again at once and keep the data they have until the new data arrives. The rest are fetched again the next time something asks for them. Nothing is removed. After a login, take two steps: **Set Auth Token** with the new token, then this node. Every Query Definition node that is observing then fetches again with that token. A plain **Observe Query** node is fetched again as well, but it re-sends exactly the headers on its **Headers** pin and never uses the token. To throw the cached data away instead, as on logout, use **Clear Query Cache**.

### Invalidate Query Definition

Plain.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Definition** | In | Query Definition | The asset |
| **Params** | In | Query Params | Values for the placeholders the definition's Query Key Template uses |
| **Mode** | In | Invalidate Mode | **Prefix** (default) also covers queries whose key starts with this one. **Exact** covers this key only |

The same as **Get Query Key From Definition** followed by **Invalidate Query**.

**On failure:** when **Definition** is not set or a placeholder used by the key has no value, a warning is logged and nothing happens. It never falls back to invalidating something else.

### Invalidate Query Table Row

Plain. The same for a definition stored as a DataTable row.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Data Table** | In | Data Table | A Data Table whose row type is Query Definition Data |
| **Row Name** | In | Name | The row that describes the endpoint |
| **Params** | In | Query Params | Values for the placeholders the row's Query Key Template uses |
| **Mode** | In | Invalidate Mode | As above |

**On failure:** a warning is logged and nothing happens when the table is not set, is not a table of Query Definitions, has no row of that name, or a placeholder used by the key has no value.

### Refetch Query

Plain.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | The exact key of the query. Keys that merely start with it are not matched |
| **Return Value** | Out | Boolean | True when a fetch was started |

Fetches one query again now, whether or not its data is stale. Whoever is observing it keeps the data they have until the new data arrives. It sends that query's own request again; only a query that is already in the cache can be refetched. A query that is waiting out a retry delay is restarted at once with a fresh retry budget.

**Return Value.** True means a fetch was **started**. That includes a fetch that then ended at once because its request could not be built (no auth token for a definition that uses `{AuthToken}`, say): the query's error pin fires for it, and **Return Value** is still true. False when a fetch for the key was already under way, the key is not in the cache, or the key is empty (a warning is logged for the last).

### Cancel Query Fetch

Plain.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | The exact key of the query. Keys that merely start with it are not matched |

Stops the request that is under way for one query, including a retry that is waiting its turn, a token refresh that is pending, and a response that has already arrived and is still being parsed. The data the query already has is kept. A **Fetch Query** node that was waiting for that request ends there; see [Fetch Query](#fetch-query).

Nodes observing the query stay subscribed and are **not told**: no pin of theirs fires for a cancellation. The one exception: if the query is carrying an error at that moment (from an earlier fetch that failed, or from an attempt of this one that was waiting to be retried), **On Error** fires with that error. A query that had no data goes back to "not loading, no data" in silence, so a widget that showed a spinner on **On Loading** would show it for ever. Such a widget should also react to **Is Loading** or **Is Fetching** read with **Get Query State**, or the graph should start the fetch again with **Refetch Query**.

**On failure:** does nothing when no request is under way. An empty **Key** logs a warning and does nothing.

### Remove Queries

Plain.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | The key, or the beginning of the keys, to remove |
| **Mode** | In | Invalidate Mode | **Prefix** (default) or **Exact**, as on **Invalidate Query** |

Throws away the cached data of matching queries.

- A query nothing is observing is dropped from the cache, and anything it had in flight is cancelled.
- A query that a node **is** observing is not dropped, because that node would never hear from it again. It is reset to Pending and fetched again at once: the node gets **On Loading** and then **On Data** with the new data. What that new request sends depends on the node. A Query Definition node builds it afresh, with the auth token that is set at that moment, never the one the previous request was sent with; with no token available and a definition that needs `{AuthToken}`, the refetch fails with Error Kind **Invalid Request** and nothing goes out. A plain **Observe Query** node re-sends exactly the headers on its **Headers** pin, an `Authorization` header typed there included.
- A node whose owner has already been destroyed does not count as observing.
- To refresh a query without it going back to loading, use **Invalidate Query**.

**On failure:** an empty **Key** logs a warning and does nothing. Do not wire this node to the **On Error** pin of the same query: against a server that keeps failing it would fetch, fail and remove again without end.

### Clear Query Cache

Plain. No pins other than exec.

Throws away everything in the cache. Queries nothing is observing are dropped. Queries that nodes are observing are reset to Pending and fetched again at once, so widgets that are on screen keep updating instead of going silent. A one-off call in progress (a Fetch Query with a verb other than GET or HEAD) is not part of the cache and is left to finish.

On logout, call **Clear Auth Token** first and then this node. A Query Definition node that is still observing builds its new request with the token that is set at that moment, which is none, so it shows an error instead of the previous player's data. A plain **Observe Query** node is different: it re-sends exactly the headers on its **Headers** pin, so one with an `Authorization` header typed there goes on using it. Stop those nodes with **Stop Observing**, or destroy their widgets, before logging out.

## Modular Query | Params

Three pure nodes. Query Params fill the `{Placeholder}`s of a Query Definition. They are template values, not URL query-string parameters: a value only ends up in the query string if the definition wrote a placeholder there. Pass plain values; each is percent-encoded where it goes into a URL and escaped where it goes into a JSON body.

### Make Query Params

Pure.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Values** | In | Map of Name to String | Placeholder name, without braces, to value |
| **Return Value** | Out | Query Params | The params |

Also the Make node for the Query Params struct. Names ignore upper and lower case.

### Set Query Param

Pure.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Params** | In | Query Params | The params to add to. Leave unconnected to start from nothing |
| **Name** | In | Name | The placeholder's name without braces: `UserId` for `{UserId}`. Upper and lower case are ignored |
| **Value** | In | String | The plain value |
| **Return Value** | Out | Query Params | A copy with the value set, replacing any value that name already had |

Chain several of these to fill several placeholders.

### Set Query Param Int

Pure. The same as **Set Query Param** for a whole number, written out as digits.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Params** | In | Query Params | The params to add to. Leave unconnected to start from nothing |
| **Name** | In | Name | The placeholder's name without braces: `Page` for `{Page}` |
| **Value** | In | Integer64 | The number |
| **Return Value** | Out | Query Params | A copy with the value set |

## Modular Query | State

Thirteen nodes for reading a query. Pure unless stated. They read the **State** that an event pin delivers, or one fetched with **Get Query State**.

### Get Query State

Pure, with a bool result. Needs a Query Client.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | The exact key of the query |
| **Out State** | Out | Query State | The query's state. A default, empty state when the return value is false |
| **Return Value** | Out | Boolean | True when the key is in the cache |

Reads what the cache holds right now, without fetching anything and without subscribing to changes. To be told when a query changes, use an Observe node. It never writes to the log, so it is safe to read from a widget binding every frame.

**On failure:** returns false and a default state when the key is not cached, and outside a running game (there is no Query Client). Nothing is logged in either case; the return value says whether there was anything to read.

### Reading a Query State

| Node | Input | Output | Meaning |
|---|---|---|---|
| **Get Query Data** | **State** (Query State) | **Return Value** (JSON Value) | The data of the query. Holds nothing until a fetch has succeeded (check **Has Data**), and is kept when a later refetch fails |
| **Is Loading** | **State** | **Return Value** (Boolean) | True while a fetch is under way and there is **no data** to show: the first load, and also a later attempt after a first load that failed (**Status** reads Error then, not Pending, which is why this asks about the data). Waiting out the pause before an automatic retry counts as under way. Use it for a full-screen spinner. Different from **Is Fetching**, which is also true for a background refresh of data that is already on screen |
| **Is Fetching** | **State** | **Return Value** (Boolean) | True whenever a request for the query is under way or waiting to be retried, including a background refresh of data that is already available |
| **Is Stale** | **State** | **Return Value** (Boolean) | True when the data is older than the query's Stale Time (always, when Stale Time is 0), has been invalidated, or does not exist yet. Stale data can still be shown. Growing stale does not start a request by itself: the data is fetched again when a node next starts observing or fetching that query, or when the query is invalidated |
| **Is Error** | **State** | **Return Value** (Boolean) | True when the most recent fetch failed. The state may still have data: a refetch that fails keeps the data it could not replace, so check **Has Data** before hiding what is on screen |
| **Has Data** | **State** | **Return Value** (Boolean) | True when the state has data to show, whether fetched just now or some time ago |
| **Get Updated At** | **State** | **Return Value** (Float) | When the data was last written, in seconds on the Query Client's internal clock. That clock is neither game time nor the time of day, so the number only means something compared with another **Updated At**. 0 means there has never been data |
| **Get Data Age Seconds** | **State**; hidden World Context | **Return Value** (Float) | How many seconds ago the data was written, by the request that fetched it or by the last successful refresh. Never negative. Returns -1 when the state has no data, and when there is no Query Client |
| **Get Query Error** | **State** | **Return Value** (Query Error) | The most recent failure. Its **Kind** is None when the last fetch succeeded |

For when **On Loading**, **On Data** and **On Error** fire on an Observe node, see [How Observe nodes decide which pin fires](#how-observe-nodes-decide-which-pin-fires).

### Reading a Query Error

| Node | Input | Output | Meaning |
|---|---|---|---|
| **Get Error Message** | **Error** (Query Error) | **Return Value** (String) | A description for logs and for developers. The wording may change between versions: branch on the kind and the status code instead |
| **Get Error Kind** | **Error** | **Return Value** (Error Kind) | What kind of failure this is. None means there is no error. This is the value to branch on |
| **Get Error Status Code** | **Error** | **Return Value** (Integer) | The HTTP status code the server answered with, such as 401 or 404. Meaningful only when the kind is **Http Status**; 0 when no answer was received |

These nodes do not fail.

## Modular Query | Auth

Three nodes that drive the built-in auth provider. Hidden World Context; need a Query Client. A Query Definition says where the token goes by writing `{AuthToken}`, typically a header named `Authorization` with the value `Bearer {AuthToken}`. The plain **Observe Query** and **Fetch Query** nodes do not use the token. See [Authentication](/docs/query/authentication/).

### Set Auth Token

Plain.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Token** | In | String | The token itself, as the server issued it. Text that goes around it, such as the word `Bearer`, belongs in the definition's header |

Gives the Query Client the access token to send. From this call on, every request made from a Query Definition sends the token given here, including a retry that was waiting its turn.

This node does not fetch anything again by itself. After a login, call **Set Auth Token** and then **Invalidate All Queries**, so that what is on screen is fetched with the new token. When the server rejects a token, the query's error pin fires with Error Kind **Http Status** and status code 401: log the player in again and take the same two steps.

The plain **Observe Query** and **Fetch Query** nodes never use the token. They send exactly the headers on their **Headers** pin, on every fetch.

The token is kept in memory for this game instance only; it is never saved and never written to the log. Spaces and line breaks around it are dropped. Setting the token the provider already holds changes nothing. An empty **Token** does the same as **Clear Auth Token**.

**On failure:** a token that still has a line break inside it after the ends are trimmed is refused with a warning, and the token set before stays in use (or there is still no token). If the project installs its own auth provider from C++, a warning is logged and nothing changes.

### Clear Auth Token

Plain. No pins other than exec.

Forgets the token given to **Set Auth Token**, for example on logout. From then on a Query Definition that needs `{AuthToken}` is not sent at all: its error pin fires with Error Kind **Invalid Request**. On logout, follow it with **Clear Query Cache**, which throws away what was fetched with the old token, so no Query Definition node goes on showing the previous player's data.

Plain **Observe Query** nodes are not affected by this node: they never used the token, and go on sending whatever is on their **Headers** pin. Stop them with **Stop Observing**, or destroy their widgets, before logging out.

**On failure:** with a provider the project installed from C++, a warning is logged and nothing changes.

### Has Auth Token

Pure.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Return Value** | Out | Boolean | True when a token is available for `{AuthToken}` right now |

True when a token was given to **Set Auth Token** and has not been cleared, or when the project's own auth provider currently has one. It does not say whether the server still accepts that token. Returns false, without a warning, when there is no Query Client.

## Modular Query | Debug

### Get Query Debug Info

Plain, with a bool result (not pure: it measures the cached data by writing it out as text, which a pure node would repeat for every pin read).

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Key** | In | Query Key | The exact key of the query |
| **Out Info** | Out | Query Debug Info | The bookkeeping. Default values when the return value is false |
| **Return Value** | Out | Boolean | True when the key is in the cache |

A development aid: how many nodes observe the query, whether a request is really under way, when it will be retried or dropped, the last URL it fetched, and the size of its data. **Raw Body** is filled in only when raw bodies are kept (**Keep Raw Body** in the query's Options, or **Keep Raw Body By Default** in Project Settings). Do not call it every frame.

**On failure:** returns false and default values when the key is not cached or there is no Query Client.

## Modular Query | JSON

Twenty-three nodes for parsing, inspecting, converting and building JSON Values and for taking one step into a value. The JSON nodes use a "value plus success" pattern throughout: a type mismatch or a missing field is an ordinary outcome reported through a bool, never a Blueprint runtime error and never a log line.

The naming rule:

- **Try Get X** is pure. It returns the value and has a bool output next to it (**Success** for a value already in hand, **Found** for a lookup).
- **Get X** branches. It has **True** and **False** exec pins, so a miss reads as a branch in the graph.

Nodes that build a whole array or parse a whole document (**Parse JSON**, **Get Array Items**, **Get Field Names**, **Get Array Path**) are never pure, so the work is done once instead of once per pin read or loop iteration.

For the meaning of typed reads, see [JSON Paths](/docs/query/json-paths/#strictness). JSON Values also compare by content, so the array nodes **Contains**, **Find**, **Add Unique** and **Remove Item** work on an array of them; see [Comparing JSON values](/docs/query/json-paths/#comparing-json-values).

### Parse JSON

Plain.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Json Text** | In | String | The JSON text to parse. Any single JSON value: an object, an array, or a bare string, number, `true`, `false` or `null` |
| **Out Value** | Out | JSON Value | The parsed value. Holds nothing when parsing failed |
| **Out Error** | Out | String | What is wrong with the text and where. Empty on success |
| **Success** | Out | Boolean | True when the text was valid JSON |

Query data arrives already parsed; this node is for JSON text that comes from somewhere else. **On failure:** **Success** is false and **Out Value** holds nothing. Empty text, whitespace-only text and text that is only a byte-order mark are errors. One leading UTF-8 byte-order mark is skipped.

### Inspection

| Node | Exec | Inputs | Outputs | Meaning and failure |
|---|---|---|---|---|
| **Get JSON Type** | Pure | **Value** (JSON Value) | **Return Value** (JSON Type) | Object, Array, String, Number, Boolean or Null. **None** means the JSON Value holds nothing at all |
| **Is Valid (JSON Value)** | Pure | **Value** | **Return Value** (Boolean) | True when the value holds a real JSON value. Null, `false`, `0` and an empty string all count. False when it holds nothing: a variable that was never set, or a lookup that found nothing |
| **Is Null** | Pure | **Value** | **Return Value** (Boolean) | True only for the JSON value `null`. False for a value that holds nothing: a missing field is not a null field |
| **JSON Num** | Pure | **Value** | **Return Value** (Integer) | The number of elements of an array, the number of fields of an object, 0 for anything else |
| **Get Field Names** | Plain | **Value** | **Return Value** (Array of String) | The names of an object's fields. Empty when the value is not an object. The order is not guaranteed to be the order of the JSON text |
| **Get Array Items** | Plain | **Value** | **Return Value** (Array of JSON Value) | The elements of an array, in order, each as a JSON Value. Empty when the value is not an array. Use it before a For Each loop |

### Conversion to text

| Node | Exec | Inputs | Outputs | Meaning |
|---|---|---|---|---|
| **As String** | Pure | **Value** | **Return Value** (String) | A string gives its text, without quotes. A number gives its digits, with no fraction for a whole number, and a large whole number such as a 64-bit id keeps every digit. A boolean gives `true` or `false`. Null, and a value that holds nothing, give an empty string. An object or an array gives compact JSON text. Nothing is shortened. Always succeeds |
| **Get JSON Preview** | Pure | **Value** | **Return Value** (String) | A short label for debugging and UI previews only. Strings are shown in quotes and cut off after 40 characters, objects and arrays are summarised as `{5 fields}` or `[3 items]`, and a value that holds nothing shows as `<none>`. Never parse or store the result |
| **To JSON String** | Pure | **Value**, **Pretty Print** (Boolean, default false) | **Return Value** (String) | Writes the value back out as JSON text: a string comes out in quotes, an object or array with everything inside it. Empty for a value that holds nothing. With **Pretty Print** the text is spread over several indented lines. A large response takes time to write out; avoid doing this every frame |

### Typed reads of a value in hand

Strict: no type is converted into another. All pure.

| Node | Output | Fails (Success is false, value is the zero value) when |
|---|---|---|
| **Try Get String** | **Return Value** (String) | The value is not a string. A number or a boolean is not converted; use **As String** for that |
| **Try Get Number** | **Return Value** (Float) | The value is not a number. A string that contains digits is not converted. A whole number too large for a float to hold exactly, such as a 64-bit id, is rounded; read those with **Try Get Integer64** |
| **Try Get Integer** | **Return Value** (Integer) | The value is not a number, has a fractional part, or does not fit in 32 bits (roughly plus or minus 2.1 billion) |
| **Try Get Integer64** | **Return Value** (Integer64) | The value is not a number, has a fractional part, or does not fit in 64 bits. Every digit of a large id survives |
| **Try Get Bool** | **Return Value** (Boolean) | The value is not a boolean. `0`, `1` and the strings `"true"` and `"false"` are not converted |

Each has the input **Value** (JSON Value) and the output **Success** (Boolean).

### Construction

All pure. Each has one input and one **Return Value** (JSON Value).

| Node | Input | Result |
|---|---|---|
| **Make Null JSON Value** | none | A JSON Value holding `null`. Not the same as an unset JSON Value, which holds nothing |
| **Make JSON Value From String** | **In** (String) | A JSON string with that text |
| **Make JSON Value From Number** | **In** (Float) | A JSON number |
| **Make JSON Value From Bool** | **In** (Boolean) | `true` or `false` |

### One step into a value

Look up one field of an object, or one element of an array. The field name is used as given and is **not** parsed as a path, so a name that contains dots works.

| Node | Exec | Inputs | Outputs | Behaviour |
|---|---|---|---|---|
| **Get JSON Field** | True/False | **Root** (JSON Value), **Field Name** (String) | **Out Value** (JSON Value), **Found** (Boolean) | **False** when **Root** is not an object or has no field of that name. A field whose value is null is there and takes **True**. **Field Name** should be in exactly the case the server sends |
| **Get JSON Index** | True/False | **Root**, **Index** (Integer) | **Out Value**, **Found** | **False** when **Root** is not an array or **Index** is out of range. The first element is 0 |
| **Try Get Field** | Pure | **Root**, **Field Name** | **Return Value** (JSON Value), **Found** (Boolean) | The same without exec pins. The value holds nothing when **Found** is false |
| **Try Get Index** | Pure | **Root**, **Index** | **Return Value**, **Found** | The same without exec pins |

On the False pin, **Out Value** holds nothing.

## Modular Query | JSON | Path

Eighteen nodes that follow a path such as `data.player.name` into a JSON Value. The full grammar, the rules and a cookbook are on [JSON Paths](/docs/query/json-paths/); in short: keys joined by dots (`data.player.name`), `[index]` for an array element (`items[0]`), `['quoted key']` for a key that contains a dot or a bracket, and an optional leading `$.` for the root. A number after a dot, as in `items.0`, is the **key** `"0"`, not an index. Write each key in exactly the case the server sends. There is no path for the root itself.

**All path nodes treat these the same way: a malformed path, a missing field and a value of the wrong type all take the False pin (or return Found = false).** The nodes do not say which of the three it was.

Every node that takes a **Path** string parses the text on every call. In a loop or on Tick, make the path once with **Make JSON Path**, keep it in a variable, and use **Resolve JSON Path** or **Try Resolve JSON Path**.

### Branching nodes (True/False)

All have the exec shape True/False and the inputs **Root** (JSON Value) and **Path** (String, or JSON Path for **Resolve JSON Path**). Each has a **Found** bool output as well.

| Node | Output | True when the path leads to |
|---|---|---|
| **Get JSON Path** | **Out Value** (JSON Value) | Any value. Holds nothing on **False** |
| **Resolve JSON Path** | **Out Value** (JSON Value) | Any value. Takes a **Path** made with **Make JSON Path** instead of text |
| **Get String Path** | **Out Value** (String) | A string. Empty on **False** |
| **Get Number Path** | **Out Value** (Float) | A number. 0 on **False** |
| **Get Integer Path** | **Out Value** (Integer) | A whole number that fits in 32 bits (roughly plus or minus 2.1 billion). 0 on **False**. Larger ids and timestamps are read with **Get Integer64 Path** |
| **Get Integer64 Path** | **Out Value** (Integer64) | A whole number that fits in 64 bits, exactly. 0 on **False** |
| **Get Bool Path** | **Out Value** (Boolean) | A boolean. False on **False**. The True and False pins say whether a boolean was **found**, not what its value is |
| **Get Object Path** | **Out Value** (JSON Value) | An object. Holds nothing on **False** |
| **Get Array Path** | **Out Value** (Array of JSON Value) | An array, as a list of JSON Values ready for a For Each loop. The list is built once, when the node runs. Empty on **False** |

### Make JSON Path

Pure.

| Pin | Direction | Type | Meaning |
|---|---|---|---|
| **Path** | In | String | The path as text, for example `data.items[0].id` |
| **Return Value** | Out | JSON Path | The prepared path |

Prepares a path so it can be resolved many times without being parsed again. Also the Make node for the JSON Path struct. **On failure:** a malformed path is not reported here; it simply never resolves.

### Pure nodes

No exec pins. Inputs **Root** (JSON Value) and **Path** (String, or JSON Path for **Try Resolve JSON Path**). Each has a **Found** bool output and a **Return Value**. Each delegates to its branching form, so the two cannot disagree about what "found" means. A pure node is evaluated again each time one of its outputs is read, so a value read three times parses the path three times.

| Node | Return Value | Found is true when the path leads to |
|---|---|---|
| **Try Get JSON Path** | JSON Value | Any value. Holds nothing when **Found** is false |
| **Try Resolve JSON Path** | JSON Value | Any value, with a path from **Make JSON Path** |
| **Try Get String Path** | String | A string. Empty when **Found** is false |
| **Try Get Number Path** | Float | A number. 0 when **Found** is false |
| **Try Get Integer Path** | Integer | A whole number that fits in 32 bits. 0 when **Found** is false |
| **Try Get Integer64 Path** | Integer64 | A whole number that fits in 64 bits. 0 when **Found** is false |
| **Try Get Bool Path** | Boolean | A boolean. False when **Found** is false |
| **Try Get Object Path** | JSON Value | An object. Holds nothing when **Found** is false |

There is deliberately no pure counterpart of **Get Array Path**: it would rebuild the whole array for every pin that reads it and on every iteration of a loop over it.

## Coverage

The headers define 83 Blueprint-callable functions, and there are four editor-only Named Pins nodes: 87 entries. **Stop Observing** is one function on each of the two handle classes, so there are 86 distinct node names.

| Source | Functions | Where on this page |
|---|---|---|
| `UMQQueryLibrary` | 34 | Keys (6), Cache (8), Params (3), State (13), Auth (3), Debug (1) |
| `UMQJsonLibrary` | 41 | JSON (23), JSON Path (18) |
| `UMQObserveQueryAction` | 2 | **Observe Query**, **Stop Observing** |
| `UMQFetchQueryAction` | 1 | **Fetch Query** |
| `UMQObserveQueryDefinitionAction`, `UMQFetchQueryDefinitionAction` | 5 | **Observe Query (Definition)**, **Observe Query (Table Row)**, **Stop Observing**, **Fetch Query (Definition)**, **Fetch Query (Table Row)** |
| Named Pins nodes (`UK2Node_MQ...`) | 4 | **Observe Query (Definition, Named Pins)**, **Observe Query (Table Row, Named Pins)**, **Fetch Query (Definition, Named Pins)**, **Fetch Query (Table Row, Named Pins)** |
| Total | 87 | |

Every node by category:

- **Keys:** Make Query Key, Make Query Key From Segment, Query Key To String, Append Query Key Segment, Get Query Key From Definition, Get Query Key From Table Row.
- **Cache:** Invalidate Query, Invalidate All Queries, Invalidate Query Definition, Invalidate Query Table Row, Refetch Query, Cancel Query Fetch, Remove Queries, Clear Query Cache.
- **Params:** Make Query Params, Set Query Param, Set Query Param Int.
- **State:** Get Query State, Get Query Data, Is Loading, Is Fetching, Is Stale, Is Error, Has Data, Get Updated At, Get Data Age Seconds, Get Query Error, Get Error Message, Get Error Kind, Get Error Status Code.
- **Auth:** Set Auth Token, Clear Auth Token, Has Auth Token.
- **Debug:** Get Query Debug Info.
- **JSON:** Parse JSON, Get JSON Type, Is Valid (JSON Value), Is Null, JSON Num, Get Field Names, Get Array Items, As String, Get JSON Preview, To JSON String, Try Get String, Try Get Number, Try Get Integer, Try Get Integer64, Try Get Bool, Make Null JSON Value, Make JSON Value From String, Make JSON Value From Number, Make JSON Value From Bool, Get JSON Field, Get JSON Index, Try Get Field, Try Get Index.
- **JSON | Path:** Get JSON Path, Make JSON Path, Resolve JSON Path, Get String Path, Get Number Path, Get Integer Path, Get Integer64 Path, Get Bool Path, Get Object Path, Get Array Path, Try Get JSON Path, Try Resolve JSON Path, Try Get String Path, Try Get Number Path, Try Get Integer Path, Try Get Integer64 Path, Try Get Bool Path, Try Get Object Path.
- **Modular Query:** Observe Query, Observe Query (Definition), Observe Query (Table Row), Fetch Query, Fetch Query (Definition), Fetch Query (Table Row), Stop Observing, and the four Named Pins nodes.
