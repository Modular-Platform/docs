---
# Generated from Plugins/ModularQuery/Docs/Guide/Workbench.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Query Workbench"
description: "After this page you can use the Query Workbench to send a request to an API from inside the editor, read the JSON response as a tree, copy a correct path for any value, and generate a Query..."
---

After this page you can use the Query Workbench to send a request to an API from inside the editor, read the JSON response as a tree, copy a correct path for any value, and generate a Query Definition asset from the request.

The Workbench is an editor tool for exploring an API before you build with it. It is not a runtime feature and it is not part of your game.

To put an endpoint into your game, try it here, click **Generate > Query Definition...**, save the asset, and choose it on a Query Definition node. [Quick Start](/docs/query/quick-start/) walks through this route.

<figure class="doc-preview">
<a href="/docs/images/query/Workbench_Get_User.png"><img src="/docs/images/query/Workbench_Get_User.png" alt="Query Workbench with a successful user request, a selected name field in the JSON tree, the Inspector and the Query Definition generation button." width="1740" height="824" loading="lazy" /></a>
<figcaption>Actual editor capture. The response helps you check the endpoint; Generate turns its request into a reusable asset.</figcaption>
</figure>

## Open it

Choose **Tools > Modular Query > Query Workbench**: in the **Tools** menu, under the **Modular Query** heading. It opens as a tab you can dock anywhere in the editor.

The Workbench has its own connection. It never uses the game's query cache, never reads the token you set with **Set Auth Token**, and cannot disturb a game that is running in the editor. It does not remember anything: the URL, headers and body you typed are gone when you close the tab.

The tab has four areas from top to bottom: the request, the response and the Inspector side by side, and a **Generate** row at the bottom.

## The request

### The request row

| Control | What it does |
|---|---|
| Verb dropdown | `GET`, `POST`, `PUT`, `PATCH` or `DELETE`. Only POST, PUT, PATCH and DELETE can carry a body. There is no HEAD in the dropdown. |
| URL box | The full address to request, starting with `http://` or `https://`. Press **Enter** to send. The Workbench does not apply the project's **Base Url** when it sends, so type the whole address. |
| **Send** | Sends the request. While a request is out the button reads **Sending...** and is disabled. It is also disabled while the URL box holds only spaces. |
| **Cancel** | Only visible while a request is out. It stops waiting, so you can send another one immediately. The server may already have received the request: cancelling a POST does not undo it. |

A request waits at most 30 seconds. Nothing is retried and nothing is cached, so every click on **Send** is a real request.

Under the tabs, a status line summarises what happened (see below).

### The tabs

The tabs are, in order, **Headers**, **Auth**, **Params** and **Body**. The Headers tab is open when the Workbench starts.

A mark after a tab name tells you what the request will contain:

- A dot (`Headers •`) means the tab holds something that will be sent. Hover for the count.
- An exclamation mark (`Auth !`, `Body !`) means the tab holds something that will **not** take effect: an Auth scheme that is not filled in, or a body typed while the verb cannot carry one.

#### Headers

Each row has a checkbox, a name, a value and an **X** button. **+ Add Header** adds a row.

- Untick a row to keep its value but leave it out of the request. This is handy for switching an `Authorization` header off to see what the endpoint does without it.
- Rows with a blank name are ignored. Names are trimmed. Values are sent exactly as typed.
- If two rows share a name (header names are not case-sensitive), only the last one is sent, and the status line says so.
- A `Content-Type` row overrides the default described under Body.

For a token or key, use the Auth tab rather than a header. What you enter there is known to be a credential, and it is never written into a generated asset.

#### Auth

Pick a type from the dropdown:

| Type | Fields | Header it sends |
|---|---|---|
| No Auth | | None. |
| Bearer Token | **Token** | `Authorization: Bearer <token>` |
| Basic | **Username**, **Password** | `Authorization: Basic <Base64 of user:password>` |
| API Key | **Header** (default `X-API-Key`), **Value** | The header you name, with the value. |

The token, password and key fields are masked. The credential lives only in this editor session. It is not saved anywhere, and **Generate** writes `{AuthToken}` into the asset, never the value you typed.

A scheme that is not filled in sends nothing, instead of sending `Bearer ` with nothing after it. A row on the Headers tab that has the same name as the Auth header replaces it, and the status line says so.

#### Params

Query-string parameters, in the same row layout as Headers. They are merged onto the URL:

- A query string typed into the URL box is kept exactly as typed. Rows are added after it.
- Names and values are URL-encoded. A value that is exactly one placeholder, such as `{Page}`, is left as typed, so a generated Query Definition keeps it as a parameter.
- Rows go in front of a `#fragment`, never after it.
- Unticked rows and rows with a blank name are skipped.

#### Body

A multi-line box for the request body. It is sent exactly as typed, as UTF-8. If the body is not empty and no `Content-Type` header is set, the Workbench sends `Content-Type: application/json`.

If the verb is `GET`, the body cannot be sent. The tab shows a warning ("GET cannot carry a body - this will not be sent...") and the status line notes that the body was not sent. Switch to POST, PUT, PATCH or DELETE to send it.

### The status line

The line under the tabs describes the last action:

| After | It shows |
|---|---|
| Send | `GET https://... ...` while waiting. |
| A response | `HTTP 200 in 0.12s, 510 characters`. The size is in characters, not bytes, because the response is already decoded. |
| An empty body | `HTTP 204 in 0.1s, empty body`. |
| A body that is not JSON | `HTTP 200 in 0.1s, 1,024 characters - not JSON: <why>`. |
| A failure | `Failed after 0.5s - Server responded with HTTP 404.` or the network error. |
| Cancel | A note that you are no longer waiting and that the server may still have acted on the request. |
| Copy Path | `Copied path: <path>`. |
| Generate | What was created and the first notes (see below). |

The line shows about seven lines of text. Hover over it for the full message.

## The response

### The tree

A response that parses as JSON appears in the **Response** panel as a tree. The root is labelled `$` and is open when the response arrives. Each row shows the **type** (`Object`, `Array`, `String`, `Number`, `Boolean` or `Null`), the label (a field name, or `[3]` for an array element) and a short preview of the value.

The preview is for scanning, not for reading data: strings are cut at 40 characters, and numbers are rounded for display. Select a row to see the exact value in the Inspector.

A response with a non-2xx status still shows its body in the tree when that body is JSON, so you can read the server's error document. The status line reports the failure.

### The Inspector

Select a row and the **Inspector** on the right shows:

| Field | Content |
|---|---|
| **Path** | The path to this node, ready to paste. |
| **Type** | The JSON type. |
| **Value** | A scalar as it is. An object or array pretty-printed. |
| **Copy Path** | Copies the path to the clipboard. |

Paste the path into a **Get String Path** node (or any other JSON path node), a **Make JSON Path** node, or an `FMQJsonPath` field. Paths are written in the canonical form: `data.items[0].id`, with `['quoted key']` for a key that contains a dot or a bracket. See [JSON Paths](/docs/query/json-paths/).

The path of an array element uses its index, for example `items[0].name`. To read every element, loop over the array with **Get Array Path** or **Get Array Items** instead of writing a path per element.

The root row has no path. A path cannot name the whole document, so the Inspector shows "(document root - select a field to get a path)" and **Copy Path** is disabled. To use the whole document in a graph, use the JSON Value you already have.

### Large responses and responses that are not JSON

- The Workbench does not limit the size of a response. It parses the response on the editor's main thread, so a very large one can make the editor pause for a moment.
- Rows are built when you expand them. A container shows its first 500 entries, followed by "... N more not shown". The path of an entry that is not listed is the path of one that is, with a different index or name.
- The Inspector writes a container out in full only when it is small enough (up to 2000 nodes, 32 levels and about 262,000 characters of string data). It cuts the text it shows at 4096 characters and says how many there were. A larger container is summarised as, for example, `[50000 items]` plus its first ten entries; expand it in the tree to read it.
- A body that does not parse as JSON, such as an HTML error page, appears as read-only text instead of a tree. Only the first 65,536 characters are shown, with a line saying how many there were in total.
- An empty body shows neither tree nor text. The status line says "empty body". A running game treats an empty body from a successful response as JSON `null`, but the Workbench has nothing to show for it.

## Generate a Query Definition

The **Generate** row at the bottom has a **Query Definition...** button. It is enabled whenever the URL box holds something, so you do not have to send the request first, although you will usually want to know it works.

It turns the current request (verb, URL, Params, headers, Auth and body) into a Query Definition asset. The response is not used. The result is a starting point to check and correct, not a finished asset. The settings of the asset are described in [Query Definitions](/docs/query/query-definitions/).

### What happens when you click it

1. A save dialog titled **Create Query Definition** opens at `/Game` with a suggested name such as `MQ_GetUser`. The dialog lists Query Definitions only.
2. The asset is created, or updated if you picked an existing one. It opens in an asset editor so you can review it. It is **not saved to disk**; the package is marked as modified and you decide when to save.
3. The status line says what was created and shows the first two notes, with credential notes first. If there are more it says "...and N more: every note is in the Output Log."
4. Every note is also written to the Output Log under `LogModularQuery`, starting with `Query Workbench: created Query Definition 'MQ_GetUser' - N note(s), of which M about credentials.` Search the log for `Query Workbench:` to find it again. The status line is replaced the next time you click anything, so the log is where to read the notes later.

A note says what was changed and where. It never quotes a value that might be a secret, so nothing you typed ends up in the log file.

### What it guesses

**Ids in the path become placeholders.** A segment that is all digits, a GUID (hyphenated, in braces, or 32 hex digits), or a run of 16 or more hex digits that contains both letters and digits is replaced by a `{Param}`, named after the literal segment before it, singularised, plus `Id`.

| You typed | Generated Url Template |
|---|---|
| `https://jsonplaceholder.typicode.com/users/1` | `https://jsonplaceholder.typicode.com/users/{UserId}` |
| `/players/1/friends/2` | `/players/{PlayerId}/friends/{FriendId}` |
| `/v1/status` | `/v1/status` (`v1` is not all digits, so it stays) |
| `/42` | `/{Param1}` (nothing before the id to name it after) |

The rest of the path is kept exactly as typed, a trailing slash included, because `/players` and `/players/` are two addresses on many servers. The guess is a heuristic: `/page/2` becomes `/page/{PageId}`, which may not be what you meant. Each such replacement leaves a note ("Path segment '2' looked like an id, so it became {PageId}. If it is actually a fixed part of the URL, put it back.").

**The cache key comes from the path.** The literal segments, in PascalCase, and the placeholders, in order, form the **Query Key Template**: for `/users/1` that is `Users`, `{UserId}`. This keeps prefix invalidation useful (invalidating `Users` covers every user). The host and the query string are not part of the key. If the path has no usable segments, the key is `Query` and a note asks you to give it a real name.

**The URL is made relative to your Base Url.** If you have set **Base Url** in Project Settings and the URL sits under it at a path boundary, the generated template is relative (`/users/{UserId}`), so the asset follows the setting. Otherwise the URL stays absolute and a note says why. A URL that is the Base Url itself, with no path, also stays absolute.

**The query string is kept as typed.** `?page=2` is often a parameter and `?format=json` often is not, and nothing in the request tells them apart. The note lists the kept names. If one of them varies, replace its value with a placeholder by hand, and add the same placeholder to the **Query Key Template** (`/users?page={Page}` with the key `Users`, `{Page}`): otherwise every page shares one cache entry. Validation warns when a URL placeholder is missing from the key.

**Headers and body are copied.** `Content-Type` moves to the **Content Type** field. The body is copied only for a verb that can carry one. Ordinary values in a body stay literal; the Workbench does not invent placeholders for them.

**Options are left alone.** A new asset leaves **Override Options** unticked, so it follows the Default Options in Project Settings.

### What it replaces with placeholders

A Query Definition goes into source control and into your cooked game, so values that are recognisably credentials are replaced and every replacement leaves a note.

- The **Auth** tab becomes a header with `{AuthToken}`: `Authorization: Bearer {AuthToken}`, `Authorization: Basic {AuthToken}`, or your API key header with `{AuthToken}`.
- A header whose **name** marks it as a credential, whose value starts with `Bearer ` or `Basic ` or is a JWT, or which repeats the header the Auth tab sends. The first such header takes `{AuthToken}` unless the Auth tab or an `Authorization` row already did; others get a placeholder named after the header, for example `X-Api-Key` becomes `{XApiKey}`. A scheme word in front of the value (`Bearer`, `Basic`, `Bot`) is kept.
- A value in the query string, the URL fragment, a `;name=value` matrix parameter, a form body or a JSON body (strings at any depth, including inside arrays) whose **key** marks it as a credential: `api_key=...` becomes `api_key={ApiKey}` and `"password": "..."` becomes `"password": "{Password}"`. A JWT is replaced wherever it turns up and whatever it is called.
- A path segment that looks like an opaque token (a JWT, a Telegram-style `bot<digits>:<token>`, or 20 or more characters that do not read like words). It becomes a placeholder such as `{WebhookToken}`, and never reaches the cache key or the suggested asset name as text.
- Sign-in details in the URL (`https://user:password@host`) are removed.

Names are compared after normalising them: case does not matter, `_`, `-` and `.` are ignored, and a bracketed name such as `user[password]` is read as `password`. So `refreshToken`, `client_secret`, `X-Amz-Signature` and `X-CMC_PRO_API_KEY` are recognised, while `keyword`, `sort_key`, `token_type` and `X-Request-Id` are not.

The notes tell you how to supply each value at runtime, and for named placeholders they remind you not to type the secret into a Blueprint or a DataTable.

### Its limits

Recognition is by name and by shape. These are copied as typed:

- A secret under an ordinary name, such as a header called `X-Shop-Id` that is really a key, or a query parameter called `k`.
- A short token in the path.
- A credential inside a body that is neither JSON nor form data, such as XML or plain text. A note says the body was not checked.
- A JSON number under a credential name. A quoted placeholder would change its type, so it is reported rather than replaced.

Reading the generated asset is not optional.

### Replacing an existing definition

Pick an existing Query Definition in the save dialog and confirm. The dialog asks whether you want to replace it.

- Only the request fields are written: **Verb**, **Url Template**, **Header Templates**, **Body Template**, **Content Type** and **Query Key Template**. The cache options stay as you set them, because a request tested in the Workbench says nothing about how long its result should be cached.
- The change is one undoable edit. **Ctrl+Z** restores what the asset held, and the status line says so.
- If the name belongs to an asset of another class, or to a file that cannot be read, nothing is changed and the status line says why.

### What to check in the generated asset

1. **Url Template.** Look at each `{...}`. Put back any segment that is really a fixed part of the URL.
2. **Placeholder names.** Rename any that are unclear, in both the Url Template and the Query Key Template.
3. **Query Key Template.** It must contain everything that changes the answer, general part first. A page or filter in the query string is not in the key until you add it.
4. **Query string.** Replace the values that vary with placeholders such as `{Page}`, in the URL and in the key.
5. **Header Templates.** Confirm that no real token is left, and that `{AuthToken}` is where the server expects it.
6. **Body Template.** Replace the literal values that vary with placeholders, for example `{"name": "{Name}"}`. If the Workbench rewrote the body to insert placeholders, its spacing may differ from what you typed. The **Content Type** must contain `json` (or be empty, which counts as JSON) for values to be escaped for JSON.
7. **Options.** Decide whether the project defaults suit this endpoint.
8. **Validate.** Right-click the asset and choose **Validate Assets**.
9. **Save** the asset.

## A quick connectivity check

If the Workbench cannot reach a server, you can check from the editor console:

```text
MQ.Editor.TestTransport https://api.example.com/health
```

It sends one GET (10-second timeout) and writes the HTTP status, the time taken and whether the body is JSON to the Output Log. The log gets the URL exactly as you typed it and the first 512 characters of the response, so do not use it with a URL that contains a key or token.
