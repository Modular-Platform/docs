---
# Generated from Plugins/ModularQuery/Docs/Guide/Query_Definitions.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Query Definitions"
description: "A Query Definition describes one server endpoint once, as a data asset or as a row of a DataTable: its verb, URL, headers, body, cache key and cache options, with {Placeholder}s for the parts that..."
---

A Query Definition describes one server endpoint once, as a data asset or as a row of a DataTable: its verb, URL, headers, body, cache key and cache options, with `{Placeholder}`s for the parts that vary. This page is the reference for every field, the template grammar and how values are encoded, how options layer, the CSV format for tables, and the validation rules.

See also: [Blueprint Nodes](/docs/query/blueprint-nodes/), [Project Settings](/docs/query/project-settings/), [Authentication](/docs/query/authentication/), [Quick Start](/docs/query/quick-start/).

## Contents

- [Asset or DataTable row](#asset-or-datatable-row)
- [Fields](#fields)
- [URLs, relative and absolute](#urls-relative-and-absolute)
- [Template grammar](#template-grammar)
- [Where values are encoded](#where-values-are-encoded)
- [Content Type rules](#content-type-rules)
- [When a template cannot be resolved](#when-a-template-cannot-be-resolved)
- [Options and how they layer](#options-and-how-they-layer)
- [Assets versus DataTable rows](#assets-versus-datatable-rows)
- [Importing a DataTable from CSV](#importing-a-datatable-from-csv)
- [Validation](#validation)

## Asset or DataTable row

A Query Definition can be stored in two places. Both hold the same fields, are resolved by the same code and are checked by the same validation rules.

| Storage | What it is | Used by |
|---|---|---|
| **Query Definition** asset | A data asset class (`UMQQueryDefinition`) with the fields below. One endpoint per asset. Create it from the Content Browser as a Data Asset and pick **Query Definition** as the class; see [Quick Start](/docs/query/quick-start/). The Query Workbench can also generate one from a request; see [Workbench](/docs/query/workbench/) | The `(Definition)` nodes |
| **DataTable** row | A DataTable whose row type is **Query Definition Data** (`FMQQueryDefinitionData`). Every field below is a column. A table may use a struct derived from Query Definition Data as its row type; only the endpoint fields are read | The `(Table Row)` nodes |

**Never type a real token or password into a definition.** An asset is a `.uasset`, a table is a `.uasset` or a `.csv`, and all of them go into source control. Write `{AuthToken}` and supply the token at runtime with **Set Auth Token**. Validation rejects the shapes a pasted credential usually takes; see [Validation](#validation).

## Fields

| Field as shown | C++ name and CSV column | Type | Default | Meaning |
|---|---|---|---|---|
| **Verb** | `Verb` | String | `GET` | The HTTP method: GET, HEAD, POST, PUT, PATCH, DELETE or OPTIONS. Upper or lower case and spaces around it do not matter, because it is always sent in upper case, and an empty value means GET. Anything else is refused: the request is not sent and the error names what was typed ("`GETT` is not an HTTP method that can be sent"). Validation reports an unrecognised method as an error and a spelling that is not the canonical one (`get`, ` GET `, empty) as a warning. Only POST, PUT, PATCH and DELETE carry a body: if **Body Template** is filled in on any other verb the request is still sent, but without the body, and a warning is logged once per query. Only GET and HEAD are retried automatically, and only they are served from the cache by Fetch Query |
| **Url Template** | `UrlTemplate` | String | empty | Absolute (`https://...`) or relative. A relative URL is joined to the Base Url in Project Settings. May contain `{Param}` placeholders, for example `/api/users/{UserId}/inventory`. Must not be empty, and a value of only spaces counts as empty. See [URLs](#urls-relative-and-absolute) |
| **Header Templates** | `HeaderTemplates` | Map of String to String | empty | Header name to value template. Values may contain `{Param}` and `{AuthToken}`. Names are sent exactly as written and are not templates: `X-{Typo}-Id` is the header name `X-{Typo}-Id`. A line break anywhere in a header, name or value, typed here or supplied at runtime, is refused and the request is not sent. A header written here replaces a header of the same name (compared ignoring case) added by an auth provider installed from C++ |
| **Body Template** | `BodyTemplate` | String (multi-line) | empty | The request body. Leave empty for GET. May contain `{Param}`. How values are encoded depends on the Content-Type; see [Where values are encoded](#where-values-are-encoded) |
| **Content Type** | `ContentType` | String | `application/json` | Sent as the Content-Type header when the **Body Template** resolves to something non-empty and no Content-Type header was set in **Header Templates** (or by an auth provider; a header that is there but blank counts as not set). It also decides how values are encoded in the body. If it is empty too, the body is treated as JSON in every respect: values are escaped as JSON, and it is sent as `application/json`. See [Content Type rules](#content-type-rules) |
| **Query Key Template** | `QueryKeyTemplate` | Array of String | empty (invalid) | The cache key, one template per segment. `["Inventory", "{UserId}"]` with `UserId = 123` gives the key `Inventory`, `123`. Values go into a key exactly as supplied, with no encoding. `{AuthToken}` cannot be used in a key. Must have at least one segment. Choose segments so that prefix invalidation is useful: `["Inventory", "{UserId}"]` lets a mutation invalidate `Inventory` and refresh every player's inventory at once, or `Inventory`, `123` to refresh exactly one. A key of `["GetInventoryResponse"]` throws that away |
| **Override Options** | `bOverrideOptions` | Boolean | false | Use the **Options** below for this endpoint instead of the project-wide Default Options. In the asset editor it is the tick box in front of **Options** |
| **Options** | `Options` | Query Options | built-in defaults | Cache, retry and timeout settings for this endpoint. Used only when **Override Options** is ticked; otherwise the Default Options in Project Settings apply. See [Options and how they layer](#options-and-how-they-layer) |

A new definition fails validation until **Url Template** and **Query Key Template** are filled in.

## URLs, relative and absolute

The URL is built in two steps. First the template is resolved: placeholders are replaced, each value percent-encoded. Then the result is resolved against the Base Url from [Project Settings](/docs/query/project-settings/). Spaces and line breaks around the URL, and around the Base Url, are dropped first, because a pasted URL often brings one along and a leading one would hide the scheme.

| Resolved URL | Result |
|---|---|
| Starts with `http://` or `https://` (any letter case) | Used as it is. The Base Url is ignored |
| Anything else, Base Url set | Joined to the Base Url with exactly one slash between them, whatever slashes either side already has. The Base Url may carry a path: `https://x.test/api` + `/v1/y` gives `https://x.test/api/v1/y` |
| Anything else, Base Url empty | Sent as it is. Without a scheme the engine's HTTP layer cannot connect; the exact error it reports is untested |

"Absolute" means exactly those two schemes. `//host/x`, `ftp://host/x` and `ws://host/x` are paths as far as the join is concerned, and the Base Url is put in front of them: they are the only two schemes a request can be sent to, so nothing else is given special treatment.

Consequences:

- **A URL that starts with `{Name}` can never be absolute.** The value is percent-encoded, so `https://host` arrives as `https%3A%2F%2Fhost` and is treated as a path under the Base Url. Write `{+Name}` when the placeholder holds a base URL.
- **An empty URL Template is refused.** Validation reports it as an error, and building a request refuses it too: the request is not sent, and the error pin fires with Error Kind **Invalid Request** ("... has an empty URL Template. The request was not sent."). It is never joined to the Base Url, which would turn it into a request for the root of the API. The same goes for a template that is not empty but resolves to nothing, because every placeholder in it was a `{+Name}` handed an empty value ("... has an empty URL Template once its parameters are filled in").
- The Base Url is not a template: braces in it are literal.
- To point a whole project at another server, change the Base Url, not the definitions. See [Project Settings](/docs/query/project-settings/#base-url).

## Template grammar

URLs, header values, the body and key segments are templates. The grammar is deliberately small.

```
placeholder := "{" "+"? IDENTIFIER "}"
IDENTIFIER  := [A-Za-z_][A-Za-z0-9_]*     at most 128 characters
```

| Text in a template | Result |
|---|---|
| `{Name}` | A placeholder. Replaced by the value of the parameter `Name`, **encoded** for the place the template is used |
| `{+Name}` | The same parameter with the encoding switched off: the value is inserted exactly as supplied. `{UserId}` and `{+UserId}` are the same parameter |
| `{{` | A literal `{`. The only escape. `{{UserId}` produces the text `{UserId}` |
| any other `{` | A literal `{`, with no error. This is why JSON bodies work: in `{"user": {"id": {UserId}}}` only `{UserId}` is a placeholder |
| `}` | Always a literal `}`. There is no `}}` escape, because it could not tell an escape from two closing braces of nested JSON. `{{UserId}}` therefore produces `{UserId}}` |
| `{AuthToken}`, `{+AuthToken}` | The reserved placeholder; see below |

Rules:

- **Name rules.** A name starts with a letter or underscore and continues with letters, digits and underscores, up to 128 characters. Anything else between braces is not a placeholder; it is literal text. `{User Id}`, `{user-id}`, `{3d}`, `{}`, `{+}`, `{+ Name}`, `{++Name}` and a name longer than 128 characters are all sent as literal text. Validation warns about these in the URL, header values and key segments (not in bodies); see [Validation](#validation).
- **Names ignore case.** `{userid}` and `{UserId}` are one parameter, and so are the names in **Make Query Params** and **Set Query Param**.
- **A placeholder with no value is an error**, never an empty substitution. A request to `/api/users//inventory` would be answered with something unhelpful and the actual mistake would stay invisible. See [When a template cannot be resolved](#when-a-template-cannot-be-resolved).
- **A value is never scanned again.** A value that itself contains `{Other}` is inserted as that text.
- **Extra values are ignored.** A parameter in **Params** that no template uses does nothing.
- **Reserved names.** A placeholder cannot be called `Definition`, `Params`, `Options`, `bOverrideOptions`, `WorldContextObject`, `DataTable`, `RowName`, `Execute` or `None` (compared ignoring case). Those are the names of pins on the Query Definition nodes, and `None` is how the engine spells "no name". Validation reports each as an error.
- **The reserved `{AuthToken}`.** It resolves from the auth provider (the token given to **Set Auth Token**, or your own `IMQAuthProvider`), never from **Params**, even if **Params** contains an entry called `AuthToken`. It is matched ignoring case: `{authtoken}` is the reserved one. If there is no provider, or the provider's token is empty, it is a missing value and the request is not sent. The token is encoded like any other value: percent-encoded in a URL, JSON-escaped in a JSON body, inserted as it is in a header. `{+AuthToken}` skips the encoding. It is not usable in a key.
- **Order.** The parameters a definition needs are listed in order of first appearance across the URL, the header values, the body and the key, without duplicates. The Named Pins nodes build their pins from that list, minus `{AuthToken}`.

## Where values are encoded

The same value needs different treatment in a URL, a header and a JSON body. Inserting it untouched everywhere is how a player name containing `&`, `/` or `"` becomes a request to a different endpoint, a body the server cannot parse, or an extra header nobody wrote. Pass plain values; the plugin encodes them for the place they land.

| Place | `{Name}` is | `{+Name}` is | Refused |
|---|---|---|---|
| **Url Template** | Percent-encoded as UTF-8. Only `A-Z a-z 0-9 - . _ ~` are left as they are; every other byte becomes `%XX` with upper-case hex digits. A space becomes `%20` | Inserted as it is | In the path (anywhere before the first `?` or `#`): an empty value, `.` and `..`. After the `?` these are ordinary values and are sent |
| **Header Templates** values | Inserted as it is | Inserted as it is | A value containing a carriage return or line feed. This holds for `{+Name}` too |
| **Header Templates** names | Not a template | Not a template | A line break in the name |
| **Body Template**, Content-Type contains `json`, or there is no Content-Type at all | Escaped for the inside of a JSON string: `"`, `\` and control characters (`\b \f \n \r \t`, others as `\u00xx`). The quotes are not added for you | Inserted as it is: for a number, a boolean, or a ready-made object or array | |
| **Body Template**, Content-Type contains `x-www-form-urlencoded` | Percent-encoded like a URL value, so it stays one field's value. A space becomes `%20`, not `+` | Inserted as it is | Nothing. Empty values and `..` are ordinary in a form body |
| **Body Template**, any other Content-Type | Inserted as it is | Inserted as it is | |
| **Query Key Template** segments | Inserted as it is | Inserted as it is | Nothing (`{AuthToken}` cannot resolve in a key) |

When you need `{+Name}`: when the value is already in its final form for that spot and encoding it again would break it. A whole base URL (`{+ApiRoot}/users/{UserId}`), a query string built elsewhere (`/search?{+Query}`), or a JSON number, boolean, object or array spliced into a body.

### Worked examples

**URL.** Base Url `https://api.example.com`. Template and values:

```
/users/{UserId}/inventory?search={Term}
UserId = a/b
Term   = red potion & more
```

Result:

```
https://api.example.com/users/a%2Fb/inventory?search=red%20potion%20%26%20more
```

The `/` in `UserId` cannot add a path segment, and the `&` in `Term` cannot add a query parameter. A non-ASCII value is encoded as UTF-8: `Zoë` becomes `Zo%C3%AB`.

Refused in the path: `UserId` empty, or `UserId` equal to `.` or `..`. Each would change which path is requested (`/users//inventory`, `/users/../inventory`), and no encoding can repair that, so nothing is sent. `Term` empty is fine: it gives `?search=`.

With `{+...}`:

```
{+ApiRoot}/users/{UserId}      ApiRoot = https://x.test/v2, UserId = 7
  ->  https://x.test/v2/users/7           (absolute: the Base Url is not applied)

/search?{+Query}               Query = q=sword&page=2
  ->  <Base Url>/search?q=sword&page=2
```

**Header.** Header Templates: `Authorization` = `Bearer {AuthToken}`, `X-Trace` = `{TraceId}`.

```
TraceId = abc 123        ->  X-Trace: abc 123                 (not encoded)
TraceId = abc<CR><LF>X-Evil: 1
                         ->  refused; the request is not sent  (Invalid Request:
                             the value "contains a line break, which would
                             start a new header")
```

**JSON body.** Content Type `application/json`. Template and values:

```
{"name": "{Name}", "level": {+Level}, "tags": {+TagsJson}}
Name     = Sam "Ace"
Level    = 7
TagsJson = ["a","b"]
```

Result:

```
{"name": "Sam \"Ace\"", "level": 7, "tags": ["a","b"]}
```

The body stays valid JSON however the name is spelled. Write the quotes yourself around a string value (`"{Name}"`). `{Level}` would also work for plain digits, which need no escaping; anything containing a quote needs the `+`.

**Form body.** Content Type `application/x-www-form-urlencoded`:

```
user={User}&password={Password}
User     = sam@example.com
Password = p&ss w=rd%
```

Result:

```
user=sam%40example.com&password=p%26ss%20w%3Drd%25
```

**Other body.** Content Type `application/xml`, template `<name>{Name}</name>`, `Name = <b>R&D</b>`:

```
<name><b>R&D</b></name>
```

Values are inserted untouched; you own the escaping for any format the plugin does not know.

**Key.** Query Key Template `["Inventory", "{UserId}"]`, `UserId = a/b`. The key has two segments, `Inventory` and `a/b`. As text (**Query Key To String**) it prints `Inventory/a%2Fb`. Nothing is encoded in the key itself, so a key you build by hand with **Make Query Key** matches the one the definition builds.

## Content Type rules

1. **Which Content-Type decides the encoding.** The Content-Type that will actually be sent: a Content-Type header from **Header Templates** (or from an auth provider) if there is one that is not blank, otherwise the **Content Type** field, otherwise `application/json`. If it contains `json` (ignoring case) the body is JSON-escaped. This matches `application/json; charset=utf-8`, `application/problem+json` and `application/vnd.api+json`. Otherwise, if it contains `x-www-form-urlencoded`, the body is form-encoded. Otherwise values are inserted untouched.
2. **Which Content-Type is sent.** The Content-Type that decided the encoding is also the one written into the request, so the label and the escaping cannot disagree. The **Content Type** field is sent as the Content-Type header only when the body resolves to something non-empty and no non-blank Content-Type header exists. A Content-Type header in **Header Templates** replaces the field entirely. With an empty body no Content-Type is sent from the field.
3. **An empty Content Type field means JSON.** With the field empty and no Content-Type header, the body is treated as JSON in every respect: values are escaped for the inside of a JSON string, and the request is sent as `application/json`. A header that is present but only spaces says nothing, so it counts as absent.
4. **A verb that cannot carry a body** (anything other than POST, PUT, PATCH, DELETE) drops the body and its Content-Type header when the request is sent, with one warning per query. The body template is still resolved first, so its placeholders still need values.
5. **Line breaks.** A line break in the **Content Type** field, in a header name or in a header value, however it got there, is refused: the request is not sent.

## When a template cannot be resolved

A definition that cannot be turned into a request sends nothing. The Observe and Fetch nodes report it on their error pin (**On Error**, **Failed**) with Error Kind **Invalid Request**; the message names the definition and the field. The wording can change; branch on the kind.

| Cause | Message (shape) |
|---|---|
| A placeholder has no value | `Query Definition 'MQ_GetInventory': missing parameter 'UserId' for URL.` The field is `URL`, `header 'Name'`, `body`, or `key segment N` (counting from 0) |
| `{AuthToken}` and no usable token | When the token is the only thing missing: "Query Definition 'MQ_GetInventory' uses {AuthToken} and no auth token is set, so the request was not sent. Set one with Set Auth Token once the player has logged in." Otherwise the message names the missing parameter `AuthToken` for the field that uses it. An Observe node reports it and stays subscribed; a Fetch node fails (see [Blueprint Nodes](/docs/query/blueprint-nodes/#observe-query-definition)) |
| The Verb is not a recognised method | "'GETT' is not an HTTP method that can be sent. Use GET, HEAD, POST, PUT, PATCH, DELETE or OPTIONS. The request was not sent." |
| The Url Template is empty, or resolves to nothing | "has an empty URL Template. The request was not sent." or "... once its parameters are filled in - every value it inserts was empty." |
| An empty value, `.` or `..` in the path of the URL | "parameter 'UserId' is empty, and the URL uses it in the path ..." or "... its value is '.' or '..' ...". The message never repeats the value |
| A line break in a header value | "its value contains a line break, which would start a new header. The request was not sent." |
| A line break in a header name or in the Content Type | "header '...' (set on the definition) has a line break in its name" (or "value"; "supplied by the auth provider" when the provider added it) |
| The Query Key Template is empty | "has an empty Query Key Template" |
| The row is not in the table, or the table is not a table of Query Definition Data | The message names the row and the table (and, for a wrong table, the row type it found) |

## Options and how they layer

Cache, retry and timeout settings are decided in three layers. **Each layer replaces the previous one as a whole.** Values are never mixed field by field, because "unset" is not something a number can say.

| Layer | Applies to | Used when |
|---|---|---|
| 1. **Default Options** in [Project Settings](/docs/query/project-settings/) | Every Query Definition, asset or row | The definition does not tick **Override Options** |
| 2. The definition's own **Options** | That definition | **Override Options** is ticked on the definition. Every value in **Options** is used, including the ones left at their defaults |
| 3. The **Options** pin of a `(Definition)`, `(Table Row)` or Named Pins node | That one node | **Override Options** is ticked on the node. Replaces layers 1 and 2 for that call |

- The plain **Observe Query** and **Fetch Query** nodes have no layers: they use their own **Options** pin exactly as given, and the project's Default Options are never applied to them.
- Default Options are followed live: a change takes effect for queries started afterwards, without touching any definition.
- **One key, one request.** A cached query remembers a single description of how to fetch it, and every node that starts observing or fetching it replaces that description: the URL, headers and options of the most recently registered request become the query's, even when that node was answered from the cache and sent nothing. They are what the next refetch, invalidation or retry uses. Two call sites that share a key but disagree about the URL, the headers or the options therefore overwrite each other. Always use one key with one request description.
- The eight option fields, their units and defaults are listed in [Project Settings](/docs/query/project-settings/#query-options).

## Assets versus DataTable rows

| | Query Definition asset | DataTable row |
|---|---|---|
| Identity | A hard object reference. Rename the asset and every reference follows it, through a redirector | A row name. Rename a row and every caller silently stops finding it. There is no redirector and no engine mechanism that fixes this |
| Reference Viewer | Per endpoint: "who uses GetInventory?" is answerable | Per table: Blueprints depend on "the table", not on "this endpoint" |
| Deleting one that is in use | The editor warns | The editor does not warn; the node fails at runtime on its error pin. A Named Pins node at least warns about a missing row when the Blueprint is compiled |
| Bulk authoring | One asset at a time | A hundred endpoints in one spreadsheet, imported from CSV or JSON, updated by re-importing |
| Concurrent edits | One file per endpoint | One file per table, so two people adding endpoints touch the same `.uasset`. A CSV-backed table softens this |
| Blueprint nodes | `(Definition)` | `(Table Row)`, with a **Data Table** pin and a **Row Name** pin (the row name has a dropdown when a table is selected) |
| Validation | Same rules | Same rules. The message names the row |

Use assets for an endpoint that fifty Blueprints reference by hand. Use rows for endpoints that arrive in bulk and are referenced from code or from a handful of places.

A row handle accepts any DataTable. Picking a table whose row type is not Query Definition Data is reported by name ("DataTable 'X' is not a table of Query Definitions") rather than as a missing row.

## Importing a DataTable from CSV

Make a Data Table whose row type is **Query Definition Data**, either by creating one in the Content Browser or by importing a `.csv` file and choosing that row type. Each field is a column; the column names are the C++ names in the [Fields](#fields) table.

Cell formats:

| Column | Cell contents |
|---|---|
| First column | The row name. Its header cell is conventionally `Name` |
| `Verb`, `UrlTemplate`, `BodyTemplate`, `ContentType` | Plain text. A `Verb` cell that is empty or written in lower case works but draws the validation warning |
| `QueryKeyTemplate` | An array of strings, written `("Inventory","{UserId}")` |
| `HeaderTemplates` | A map, written as pairs: `(("Accept","application/json"),("X-Trace","{TraceId}"))` |

In a CSV file a cell that contains a comma or a double quote is wrapped in double quotes, and each double quote inside it is doubled. That is why the example below is full of `""`.

A small working sheet:

```csv
Name,Verb,UrlTemplate,HeaderTemplates,BodyTemplate,QueryKeyTemplate
GetInventory,GET,/users/{UserId}/inventory,"((""Accept"",""application/json""),(""X-Trace"",""{TraceId}""))",,"(""Inventory"",""{UserId}"")"
RenamePlayer,POST,/users/{UserId}/name,"((""Authorization"",""Bearer {AuthToken}""))","{""name"": ""{Name}""}","(""Player"",""{UserId}"")"
```

The row `GetInventory` has no body. The row `RenamePlayer` sends `{"name": "<Name>"}`, JSON-escaped, with the default `ContentType` of `application/json`, and the token in the `Authorization` header.

Notes:

- A sheet does not have to carry every column. The columns it leaves out keep their defaults (above, `ContentType` is `application/json` and **Override Options** is off). The plugin's own import test sets the table's **Ignore Missing Fields** import option for this; set it on your table if the import reports missing columns.
- A JSON body template survives a spreadsheet cell, braces, quotes and all, as in `RenamePlayer`.
- The cell formats above (plain text cells, `("a","b")` for the key, `(("name","value"),...)` for the headers, CSV quote doubling) are the format an import was verified with: a sheet with the columns `Name`, `Verb`, `UrlTemplate`, `HeaderTemplates`, `BodyTemplate` and `QueryKeyTemplate`, from which requests with the expected URL, key, header and JSON body were built. The sheet printed here follows that format but was not itself imported.
- The `bOverrideOptions` and `Options` columns are untested, and so is the text format of an `Options` cell. Leave both columns out and rely on the Default Options, or set them in the Data Table editor.
- Importing a DataTable from JSON is also an engine feature; it is untested with this row type.

## Validation

The editor's data validation runs the same checks on a Query Definition asset and on every row of a table (for example **Validate Assets** in the Content Browser, and on save when validation on save is enabled in your Editor Preferences). Validation exists only in the editor: nothing here runs in a packaged game, and a definition that has errors can still be used at runtime. An error means "the data should not be saved like this", a warning means "legal, but worth a look".

For an asset every message starts with `Query Definition '<asset name>': `. For a row the engine adds the row's name.

A value is a **literal value** when it is not blank and contains no placeholder. A value with a placeholder in it is never reported by the credential checks: the secret part arrives at runtime, and what is stored is only the shape around it (`Bearer {AuthToken}`).

### Errors

| Rule | Triggers when | Example | Fix |
|---|---|---|---|
| Unknown HTTP method | **Verb** is not GET, HEAD, POST, PUT, PATCH, DELETE or OPTIONS once spaces are removed and the letters are upper-cased. An empty verb is not an error (it means GET; see the warning below) | `GETT`, `FETCH` | Use one of the seven methods. Until you do, requests built from the definition fail with Error Kind **Invalid Request** and nothing is sent |
| Empty URL | **Url Template** is empty, or only spaces | (empty) | Enter a URL or a path |
| Empty key | **Query Key Template** has no segments | `[]` | Add at least one literal segment, for example `["Inventory", "{UserId}"]`. An empty key would collide with every other empty key |
| Reserved placeholder name | Any template uses `{Definition}`, `{Params}`, `{Options}`, `{bOverrideOptions}`, `{WorldContextObject}`, `{DataTable}`, `{RowName}`, `{Execute}` or `{None}` (ignoring case) | `/rows/{RowName}` | Rename the placeholder. The Query Definition nodes already have a pin of that name |
| `{AuthToken}` in the key | A **Query Key Template** segment uses `{AuthToken}` | `["Inventory", "{AuthToken}"]` | Remove it. A token changes every time it is refreshed, and the same query would become a new cache entry each time. Put something that identifies the user in the key instead, such as `{UserId}` |
| Literal credential scheme | A header value is a literal `Bearer ...` or `Basic ...` with text after the scheme, whatever the header is called | `Authorization` = `Bearer eyJhbGci...` | Write `Bearer {AuthToken}` and supply the token with **Set Auth Token** |
| Literal value in a credential header | A header named `Authorization`, `Proxy-Authorization`, `X-Api-Key`, `Api-Key`, `ApiKey`, `X-Auth-Token`, `X-Access-Token` or `X-Amz-Security-Token` (ignoring case) has a literal value | `X-Api-Key` = `abc123` | Use a placeholder in the value, such as `{ApiKey}`, and supply the real value at runtime |
| Literal credential in the URL query | A query parameter named `api_key`, `apikey`, `api-key`, `access_token`, `refresh_token`, `client_secret`, `password`, `pwd` or `secret` (ignoring case, after percent-decoding) has a literal value | `/data?api_key=abc123` | `/data?api_key={ApiKey}` |
| Literal password in the URL | The URL starts with a scheme and has `user:password@` before the host with a literal password | `https://bob:hunter2@host/x` | Remove it, or use a placeholder |

### Warnings

| Rule | Triggers when | Example | Fix |
|---|---|---|---|
| Verb not written the way it is sent | **Verb** is a recognised method but is not exactly its upper-case spelling with no spaces around it, or is empty | `get`, ` GET `, (empty) | Write the canonical spelling (`GET`). It works as it is, but what is written is not what is sent |
| Header that may carry a credential | A header with a literal value whose name (ignoring case, `_` read as `-`) contains `token`, `secret`, `password`, `apikey`, `signature`, `session`, `credential` or `cookie`, has `auth` as a word (`Auth`, `X-Auth`, `X-Auth-Key`, `Authentication`; not `Author`), ends with `-key`, or contains `-key-` | `X-Functions-Key` = `abc123` | If it is a credential, use a placeholder. If it is an ordinary constant (`X-CSRF-Token: Fetch`), leave it |
| URL query parameter that may carry a credential | A query parameter with a literal value named `key`, `token`, `auth`, `sig`, `signature`, `appid`, `access_key`, `subscription-key`, `api_token` or `auth_token`, or ending in `_key`, `-key`, `_token`, `-token` or `signature` (ignoring case) | `/scores?key=highscores` | As above |
| Literal user name in the URL | The URL starts with a scheme and has `user@` before the host, with a literal user and no password | `https://abc123@host/x` | As above. Some services take a key in that position |
| Body field that may be a credential | The body reads as a JSON object (string fields at any depth) or as form data (`key=value&key=value`), and a field named `password`, `pwd`, `secret`, `client_secret`, `token`, `access_token`, `refresh_token`, `api_key` or `apikey` (ignoring case, `_` and `-`) has a literal value. XML, plain text, arrays and JSON that does not parse are not looked at | `{"password": "hunter2"}` | `{"password": "{Password}"}` |
| Malformed placeholder | A `{` that looks like the start of a placeholder but is not one (`{User Id}`, `{user-id}`, `{3d}`, or a name longer than 128 characters), in the **Url Template**, a header value or a key segment (bodies are exempt, because JSON is full of braces) | `/items/{item id}` | Fix the name (`{ItemId}`) or write `{{` for a literal brace. The text is otherwise sent as it is |
| Leading placeholder in the URL | The **Url Template** starts with `{Name}` rather than `{+Name}` | `{BaseUrl}/users` | `{+BaseUrl}/users`, if the value is meant to be an address or a path with slashes. If it is one path segment under the Base Url, leave it, and add it to the **Query Key Template** (see "URL parameter missing from the key" below) |
| `{AuthToken}` in the URL | The **Url Template** uses `{AuthToken}` | `/data?t={AuthToken}` | Prefer a header: `Authorization: Bearer {AuthToken}`. A URL is written to server access logs, proxy logs and the engine's own HTTP log, and the token goes with it |
| Key parameter used nowhere else | A **Query Key Template** segment uses a parameter that the URL, the header values and the body do not use (`{AuthToken}` excepted) | URL `/users/me`, key `["Users", "{UserId}"]` | Often a typo for a placeholder that is used. It is legal: a key may tell apart requests that are otherwise identical |
| URL parameter missing from the key | The **Url Template** uses a parameter that no **Query Key Template** segment uses. Every placeholder in the host and the path counts, whatever it is called (`/kv/{Key}`, `/invites/{InviteToken}`). So does every one in the value of a query parameter or of a `;` parameter after a path segment, except when that parameter's name marks a credential: compared in lower case, using the last part of a bracketed name (`user[pwd]` is `pwd`), with `_`, `-` and `.` ignored, the name is `key`, `apikey`, `appkey`, `accesskey`, `secretkey`, `subscriptionkey`, `privatekey`, `masterkey`, `authkey`, `clientkey`, `auth`, `sig`, `pwd` or `passwd`, or ends in `token`, `secret`, `password`, `signature` or `apikey`; after a `;` also a session name (`jsessionid`, `PHPSESSID`, `session_id`, `sid`). A bare `?{Token}` is a credential too. Four of those names are as often something else - `key` (`/scores?key=highscores`), `token`, `auth`, `sig` - so for them the placeholder has to say so as well: named after the parameter (`?key={Key}`, `?user[key]={UserKey}`) or like an unambiguous credential (`?key={ApiKey}`). `?key={StorageKey}` is warned about. A paging token (`pageToken`, `next_page_token`, `pagination_token`, `$skiptoken`, `continuationToken`, `resumptionToken`, `syncToken`, `cursor_token`, ...) and `appid` are not credentials here either. Never counted: `{AuthToken}`, a reserved name (already an error), the sign-in part before the host (`https://{User}:{Pass}@host`), the fragment (not part of what a server is asked for), and a `{+Name}` that starts the URL and is followed by `/`. Header and body parameters are not checked | URL `/players/{PlayerId}?region={Region}`, key `["Players", "{PlayerId}"]` | Add the parameter to the key (`["Players", "{PlayerId}", "{Region}"]`). Otherwise requests that differ only in its value share one cache entry, and every caller sees whichever response arrived last. Leave it out only if its value never changes the response |

### What validation does not check

The Content Type, header names, a body on a verb that cannot carry one, a relative URL with no Base Url, and whether a placeholder is spelled the same in every field. The first three show up at runtime as described above.
