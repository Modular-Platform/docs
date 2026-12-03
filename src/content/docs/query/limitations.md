---
# Generated from Plugins/ModularQuery/Docs/Guide/Limitations.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Limitations"
description: "After this page you know what Modular Query does not do, what has and has not been tested, and which behaviours surprise people. Read it before you commit a feature to the plugin."
---

After this page you know what Modular Query does not do, what has and has not been tested, and which behaviours surprise people. Read it before you commit a feature to the plugin.

## Platforms and versions

| | Status |
|---|---|
| Unreal Engine 5.8 | Supported. |
| Other engine versions | Untested. |
| Win64 | The only platform the plugin has been built and tested on. |
| Mac, Linux, Android, iOS, consoles | Untested. The plugin descriptor restricts all three modules (runtime, editor and Blueprint editing support) to Win64, so a build for any other platform does not contain the plugin's code. Blueprints that use its nodes cannot be expected to work there. |
| Dedicated server builds | Untested. |

The descriptor marks version 0.1.0 as Beta.

The Query Workbench and the four Named Pins nodes exist only in the editor. They are not part of a packaged game. A Named Pins node is replaced at compile time by the plain node it stands for, so the compiled Blueprint runs the same way.

## Not in this version

These features are not available. Where there is a workaround it is given.

| Missing | What to do instead |
|---|---|
| A mutation node that invalidates related queries automatically after a successful write | Use **Fetch Query** with `POST`, `PUT`, `PATCH` or `DELETE`, and call **Invalidate Query** (or **Invalidate Query Definition**) from its **Completed** pin. There are no optimistic updates. |
| Pagination and infinite queries | Treat each page as its own query with its own key, for example `Players`, `Page`, `2`. Combining pages and fetching "the next page" is up to your graph. |
| Named selectors on a Query Definition | Read values with path strings. Keep a path in a variable with **Make JSON Path** if you use it often. |
| Struct generation, typed results and schema inference | The data is always a dynamic **JSON Value**. There are no generated structs and no typed output pins. |
| Polling, refetch on a timer, refetch when the network returns or the window gains focus | Nothing refetches by itself while data ages. Call **Invalidate Query** from a timer if you want polling. |

Outside the scope of the plugin:

- Offline persistence and any disk cache. The cache lives in memory for the life of the game instance.
- WebSocket and other realtime connections.
- GraphQL helpers, OpenAPI import and code generation.
- Detection of whether the network is available.

## HTTP

- Requests go through the engine's HTTP module. How many run at once is governed by that module's own limits, and the plugin does not add a queue or priorities.
- **Responses must be JSON.** A successful response whose body is not valid JSON fails with `Parse Failed`. There is no way to read binary data or plain text through the query nodes. An empty or whitespace-only body is accepted and gives JSON `null`.
- **Methods.** The plugin sends GET, HEAD, POST, PUT, PATCH, DELETE and OPTIONS. The method is read ignoring case and the spaces around it, and an empty method means GET. Anything else, such as `GETT`, is refused with an `Invalid Request` error and nothing is sent; on a Query Definition, validation reports it as an error. Only POST, PUT, PATCH and DELETE send a body. Only GET and HEAD are retried or answered from the cache. The Query Workbench's verb dropdown offers GET, POST, PUT, PATCH and DELETE, with no HEAD or OPTIONS.
- **Addresses.** A URL is used as it is only when it starts with `http://` or `https://`, in any case. Anything else, including `//host/path`, `ftp://host/path` and `ws://host/path`, is treated as a path and joined to the **Base Url**. Spaces and line breaks around a URL are ignored.
- **Error responses give you the status code and a message, not the body.** If your API returns a JSON error document with a 4xx or 5xx, the nodes do not expose it.
- **Request bodies are text.** The **Body** pin and the **Body Template** are sent as UTF-8. There is no node for multipart forms or binary uploads.
- **There is no response size limit.** The whole response is read into memory as text, parsed, and kept as a parsed tree in the cache. A very large response costs a lot of memory and parse time. A response that the engine's HTTP layer itself refuses as too large is reported as `Connection Failed`.
- A GET or HEAD with a body is sent without it (a warning is logged once per query). The engine's HTTP layer would otherwise refuse the request.
- Error message text is for developers and may change. Branch on **Get Error Kind** and **Get Error Status Code**.

## JSON

- **Root.** Any JSON value is a valid document: an object, an array, a string, a number, `true`, `false` or `null`. One leading UTF-8 byte-order mark is skipped. A path cannot name the root itself; to use the whole document, use the JSON Value you already have. The path syntax is in [JSON Paths](/docs/query/json-paths/).
- **Parser strictness.** A bare scalar document is held to the standard: `true`, `false` and `null` in lower case only, and `True`, `NaN`, `inf`, `+1`, `01`, `1.` and `.5` all fail. Inside an object or array the engine's reader is more lenient than the standard, accepting those spellings and a trailing comma in an array. The plugin does not tighten that.
- **Number precision.** Numbers keep the text they were written with. **Try Get Number** gives a floating-point value, so a whole number above 2^53 (a 64-bit id, a timestamp in microseconds) is rounded. Read those with **Try Get Integer64** or **Get Integer64 Path**, or take them as text with **As String**, which keeps every digit. **Try Get Integer** and **Get Integer Path** fail for a number with a fractional part and for one outside the 32-bit range (about plus or minus 2.1 billion). Numbers written like `42.0` or `1e3` count as whole numbers. A number too large for any floating-point value (`1e400`) fails the number nodes; **As String** still returns its text.
- **No conversions.** The typed reads are strict. A string that contains digits is not a number, `0` and `1` are not booleans, and the strings `"true"` and `"false"` are not booleans. A mismatch is reported as not found, never as a Blueprint error. **As String** converts any value to text.
- **Key case.** Write every key in exactly the case the server sends. In UE 5.8 the engine's JSON object currently ignores case when it looks a key up, so `data.Player.NAME` finds `data.player.name`. That is an engine implementation detail, not something the plugin promises, and it can change with an engine update. For the same reason a document with two members whose names differ only by case, such as `{"Id": 1, "id": 2}`, keeps only one of them (the last) after parsing, and nothing reports the loss.
- **Field order.** **Get Field Names** does not guarantee the order of the JSON text.
- **Comparing.** Two JSON Values are equal when they hold the same content, which is what the engine's **Contains Item**, **Find Item**, **Add Unique** and **Remove Item** array nodes use on an array of them. Objects are equal whatever the order of their fields, with field names compared exactly. Arrays must match element by element, in order. Strings must match exactly, letter case included. Numbers are equal by value, so `1`, `1.0` and `1e0` are equal, but a parsed number is compared by its digits, so `76561198000000001` does not equal `76561198000000000`. A number is never equal to a string, a boolean or null: `1` is not `"1"`, and `0` is not `false`. A JSON Value that was never set equals only another one that was never set, not null, an empty string or `0`.
- **Saving.** A JSON Value cannot be stored in a SaveGame or replicated. Convert it with **To JSON String** first.
- **Previews.** **Get JSON Preview** and the Workbench's row previews are for display only. Do not parse or store them.
- **Cost.** Path nodes that take text parse the path on every call. In a loop or on tick, build a path once with **Make JSON Path** and use **Resolve JSON Path** or **Try Resolve JSON Path**. A pure node runs again each time one of its outputs is read.
- Documents nested extremely deeply have not been tested.

## Templates

A `{Placeholder}` is `{`, a name that starts with a letter or underscore and continues with letters, digits or underscores (up to 128 characters), and `}`. [Query Definitions](/docs/query/query-definitions/) is the full reference for templates.

| Where the value goes | How it is written |
|---|---|
| Url Template | Percent-encoded as UTF-8, leaving only `A-Z a-z 0-9 - . _ ~` as they are. A value can never add a path segment or a query parameter. |
| Header value | Inserted as it is. A value with a line break is refused. |
| Body, when the Content Type contains `json`, or is empty | Escaped for the inside of a JSON string. Write the quotes yourself: `{"name": "{Name}"}`. An empty Content Type means `application/json`, both for this escaping and for the header that is sent. |
| Body, when the Content Type contains `x-www-form-urlencoded` | Percent-encoded, so one value stays one field's value. |
| Body, any other Content Type | Inserted untouched. XML and similar formats need their own escaping. |
| Query Key Template | Inserted untouched. A key is never parsed. |

- **`{+Name}`** inserts the value untouched. Use it when the value is already in its final form: a whole base URL (`{+ApiRoot}/users/{UserId}`), a query string built elsewhere (`/search?{+Query}`), or a JSON number, boolean, object or array in a body (`{"count": {+Count}}`).
- **`{{`** writes a literal `{`. There is no `}}`: a `}` is always a literal.
- **A malformed placeholder is literal text at runtime.** `{User Id}`, `{user-id}` and `{3d}` are sent as written. Validation warns about them in the Url Template, in header values and in key segments, but not in bodies, which are full of braces.
- **Refused values.** In the path of a URL (before any `?` or `#`) an empty value, `.` and `..` are refused and nothing is sent, because each would request a different path. After the `?` they are ordinary. A value with a line break in a header is refused even with `{+Name}`.
- A placeholder with no value is an error, never an empty substitution. The query fails with `Invalid Request` and names the placeholder.
- **A value is never scanned again.** A value that contains `{Other}` is inserted as that text.
- Names are not case-sensitive: `{userid}` and `{UserId}` are one parameter.
- Header **names** are literal. A placeholder in a header name is not substituted.
- A Url Template that **starts** with `{Name}` can only ever produce one path segment under the Base Url, because the value is encoded. Write `{+Name}` if the value is a whole address. Validation warns about it.
- **Reserved names.** A placeholder cannot be called `Definition`, `Params`, `Options`, `bOverrideOptions`, `WorldContextObject`, `DataTable`, `RowName`, `Execute` or `None` (names are not case-sensitive). The Definition nodes already have pins with those names. Validation reports it as an error, and a Named Pins node does not compile.
- `{AuthToken}` is reserved for the auth provider, cannot be supplied through Params, and cannot be used in a Query Key Template.
- Placeholder values are plain strings. Use **Set Query Param Int** for whole numbers; there is no other typed value.

## DataTable rows

A DataTable whose row type is **Query Definition Data** can hold endpoints in bulk. Choose assets for endpoints you wire up by hand and rows for endpoints you import. Rows cost you:

- **No redirectors.** Renaming or deleting a row breaks every node that names it, and nothing warns you. The **Row Name** list then shows a blank entry for the name that is no longer in the table. A node that names a missing row, or a table that is not a table of Query Definition Data, reports `Invalid Request` at runtime with a message that names the row and the table. The Named Pins versions warn about a missing row when the Blueprint is compiled.
- **No per-endpoint references.** The reference viewer shows that a Blueprint depends on the table, not on one row, so "who uses this endpoint" cannot be answered.
- **Deleting is unguarded.** Deleting an asset that is in use warns. Deleting a row that is in use does not.
- **One file.** Two people adding endpoints edit the same asset. A table imported from CSV softens this.

## The four Named Pins nodes

The nodes are **Observe Query (Definition, Named Pins)**, **Observe Query (Table Row, Named Pins)**, **Fetch Query (Definition, Named Pins)** and **Fetch Query (Table Row, Named Pins)**. Each reads the selected definition in the editor and creates one text pin per placeholder.

Each node is always in one of two shapes, decided by its endpoint pins alone:

| Shape | When | What the node shows |
|---|---|---|
| Literal | Nothing is connected to **Definition** (or to **Data Table** and **Row Name**). | One named pin per placeholder. The **Params** pin is hidden. |
| Wired | Something is connected to an endpoint pin. | No named pins, because the endpoint is only known while the game runs. The **Params** pin appears, as on the plain node. |

Things to know:

- Every named pin is a string. The pins follow the placeholders in order of first appearance across the URL, header values, body and key.
- `{AuthToken}` never gets a pin.
- If the node goes back to the Literal shape while **Params** is still connected, **Params** stays until you disconnect it, and a named pin wins over an entry of the same name in the map.
- **Refresh Node.** If you edit the definition after placing the node (add a placeholder, remove one), the node does not change by itself. The Blueprint fails to compile with an error that lists what was added and removed, until you right-click the node and choose **Refresh Node**. This holds after a reload too: a saved node keeps the pins it was saved with, so a definition that was edited while the Blueprint was closed is reported when the Blueprint compiles, and when you cook, instead of being quietly reconciled. Without that, a value wired into a placeholder that no longer exists would vanish.
- **Names that cannot have a pin.** A placeholder with a reserved name, or one named like any pin of the node itself, gets no pin and makes the Blueprint fail to compile. That covers the output pins and the Handle as well as the inputs, so `{State}`, `{OnData}`, `{Completed}` and `{Handle}` all count. The error names the plain node to use instead, which takes the values through a **Params** map, and says you can rename the placeholder in the definition.
- **Params cannot be split** into its members on these nodes. Connect a **Make Query Params** node to **Params** instead.
- A node with no definition selected compiles with a warning and fires its error pin (**On Error** or **Failed**) every time it runs. A table row that cannot be found gives a warning too. A node that nothing leads into reports nothing, so a half-finished graph still compiles.
- A missing auth token is not one of the start-up problems that end an Observe node. See [Authentication](/docs/query/authentication/).
- The handle that **Observe Query (Definition, Named Pins)** and the Table Row version give out is of type **Observe Query Handle (Definition or Table Row)**, which is a different type from the raw **Observe Query** node's **Observe Query Handle**. A variable holds one or the other.
- Use the plain **(Definition)** or **(Table Row)** node when the definition is chosen while the game runs or the values arrive as a **Query Params** map.

## The raw Observe Query and Fetch Query nodes

They send exactly what their pins say, and:

- They do not fill in `{Placeholder}`s, do not send the auth token or any provider header, and do not recover from a rejected token.
- The project's Default Options are not applied. Their **Options** pin is used as given, and a new pin starts with the built-in defaults.
- Their request is fixed when the node runs. Every later refetch, retry and refresh sends the same URL, headers and body. That includes an `Authorization` header you typed into **Headers**: **Set Auth Token** and **Clear Auth Token** do not change it, and **Clear Query Cache** sends it again. Stop such a node with **Stop Observing**, or destroy its widget, before you log a player out.
- Nothing checks that the **Key** matches the URL. If two nodes use one key with different URLs, they share data and the node that registered last decides the next request.
- A relative **Url** is joined to the project's **Base Url**. A **Url** that is empty, or only spaces, is reported as an error and nothing is sent, instead of being turned into the Base Url.
- **Verb** is read ignoring case and spaces; an empty one means GET and an unrecognised one is refused. See *HTTP* above.

## Behaviours to be aware of

These follow from how the cache works; [Concepts](/docs/query/concepts/) explains each one.

- Observers are guaranteed the latest state, not every state. A node can miss a failure that another node restarted on the spot.
- The three pins of an Observe node do not report the start of a background refresh. Read **Get Query State** and **Is Fetching** if you need an indicator.
- Stale data is refreshed only when a node starts observing or fetching it, or when you invalidate or refetch. It is not refreshed on a timer.
- An error stays on a query until a fetch succeeds, including while the next fetch or a retry runs. The state can therefore be both fetching and in error. **Fetch Query** is not misled by that: a call answered from the cache gets **Completed** whatever an earlier refetch left on the query.
- **On Error** fires at the end of every failed fetch cycle. A query that keeps failing keeps firing it. Throttle messages in your UI.
- **On Error** fires with the first state of a new node only if the query is idle with an error. It does not fire for an old error while a new attempt is under way.
- **On Loading** fires for every fetch that gets under way for a query with no data, so a retry button on a failed screen shows the spinner again. It does not fire for the automatic retries inside one fetch, nor for a refresh of data that is already there.
- **Cancel Query Fetch** does not tell the nodes that observe the query. A widget that showed a spinner on **On Loading** keeps showing it, unless it also reads **Is Loading** or **Is Fetching** with **Get Query State**, or the graph starts again with **Refetch Query**.
- A **Fetch Query** node that cannot start (an empty key, no running game, an unset definition, a missing parameter, a missing auth token) fires **Failed** one step later, after its own output pin, never before it. **Observe Query** nodes report the same problems at once, and a pin may fire before the node's own output pin does.
- An invalidation that arrives in the same frame as the request it would replace leaves that request running.
- **Remove Queries** and **Clear Query Cache** never leave an observed query empty and silent. They reset it and fetch it again. A plain **Observe Query** node fetches again with the headers it was given; see above.
- A widget that has been removed from the screen but not yet garbage collected still receives updates. Call **Stop Observing** from **Event Destruct** if that matters.
- **Get Query Debug Info** measures the cached data by writing it out as text every time it runs. Do not call it every frame.
- **Updated At** is on the Query Client's internal clock, which is neither game time nor the time of day. Compare it only with another **Updated At**, or use **Get Data Age Seconds**.
- Several nodes that use the same key share one cache entry, and each one that starts observing or fetching replaces the request the entry will use next. Give each distinct request its own key.

## Tests that ship with the plugin

The plugin's automated tests are part of its source (under `Private/Tests` in each module) and run in the editor's Automation system. Some integration tests need a local test web server listening on `127.0.0.1:8787`. That server is development material and is not part of the packaged plugin. Without it, those tests log a warning that starts with `SKIPPED - ModularQuery integration test server is not reachable` and finish without testing anything, so a run with no server proves less than a run with it. One editor test calls a public web API and runs only when the editor is started with `-MQExternalTests`. You do not need any of this to use the plugin.

## Changelog

### 0.1.0

First public release.
