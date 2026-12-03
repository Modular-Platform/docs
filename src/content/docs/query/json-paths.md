---
# Generated from Plugins/ModularQuery/Docs/Guide/JSON_Paths.md by scripts/sync-content.mjs - edit the source, not this file.
title: "JSON Paths"
description: "A JSON path is a short text such as data.player.name or data.items[0].id that names one place inside a JSON document."
---

A JSON path is a short text such as `data.player.name` or `data.items[0].id` that names one place inside a JSON document. This page is the precise contract for the path syntax, for the three families of nodes that read a value, and for how numbers and text are converted.

See also: [Blueprint Nodes](/docs/query/blueprint-nodes/#modular-query--json--path), [Workbench](/docs/query/workbench/), [Cpp API](/docs/query/cpp-api/).

## Contents

- [Syntax](#syntax)
- [Rules](#rules)
- [What returns false](#what-returns-false)
- [Key case](#key-case)
- [No path for the root](#no-path-for-the-root)
- [The canonical form](#the-canonical-form)
- [Choosing an accessor](#choosing-an-accessor)
- [Strictness](#strictness)
- [As String, Get JSON Preview and To JSON String](#as-string-get-json-preview-and-to-json-string)
- [Integers and the Integer64 nodes](#integers-and-the-integer64-nodes)
- [Comparing JSON values](#comparing-json-values)
- [Cookbook](#cookbook)

## Syntax

```
path    := root? step ( '.' key | bracket )*
root    := '$' '.'?
step    := key | bracket
key     := one or more characters, none of them '.', '[' or ']'
bracket := '[' index ']'  |  '[' quoted ']'
index   := one or more decimal digits, 0 to 2147483647
quoted  := a ' ... ' string or a " ... " string; inside it a backslash makes the next
           character literal
```

The examples in the next section read this document:

```json
{
  "data": {
    "player": { "name": "Alice", "level": 12, "active": true, "title": null },
    "items": [ { "id": 1 }, { "id": 2 } ]
  },
  "matrix": [ [1, 2], [3, 4] ],
  "list": ["x", "y"],
  "a.b": "literal",
  "$schema": "v1",
  "meta": { "$schema": "v2" },
  "0": "zero"
}
```

## Rules

| Rule | Example | Result |
|---|---|---|
| Keys are joined by dots | `data.player.name` | `"Alice"` |
| `[n]` selects an array element; the first element is 0 | `data.items[1].id` | `2` |
| Brackets chain, and need no dot before them | `matrix[1][0]` | `3` |
| A path may start with a bracket | `[0].id` on the array `[{"id": 7}]` | `7` |
| `.n` after a dot is the object **member named** `"n"`, never an index | `list.0` | not found: `list` is an array and a key does not resolve on an array |
| The same index in brackets | `list[0]` | `"x"` |
| A key that is made of digits is looked up as a key | `0` | `"zero"` |
| A key applied to an array, or an index applied to an object, does not resolve | `data[0]` | not found |
| A bracket-quoted key may hold anything, including `.`, `[`, `]` and quotes | `['a.b']` | `"literal"` |
| Single or double quotes | `["a.b"]` | `"literal"` |
| A quoted key may stand anywhere a key can | `data['player'].name` | `"Alice"` |
| In a quoted key a backslash makes the next character literal. The only escape; `\n` is the letter `n`, not a newline | `['it\'s']` names the key `it's`; `['a\\b']` names the key `a\b` | |
| `['']` names the empty key | `['']` | the member named `""` |
| A leading `$` is always the root marker, with or without a dot after it | `$.data.player.name` and `$data.player.name` | `"Alice"`, the same as without the `$` |
| So a top-level key that starts with `$` must be quoted. Further down it needs no quoting | `['$schema']` and `meta.$schema` | `"v1"` and `"v2"`. The path `$schema` selects the key `schema` |
| Whitespace is significant and never trimmed | `data. player` | the key `" player"`, so not found |
| Quotes, backslashes, `$` and `-` are ordinary characters in a bare key | `it's` | one key, `it's` |
| Negative indices are rejected | `data.items[-1]` | malformed |
| An index must be 0 to 2147483647 | `[99999999999]` | malformed |
| An index past the end of an array is not malformed, it is missing | `data.items[5]` | not found |
| A dot must be followed by a key | `a.`, `a..b` | malformed |
| After a bracket the next step needs `.` or `[` | `a[0]b` | malformed |
| Brackets must be closed and may not be empty or padded | `a[`, `a[]`, `[ 0 ]`, `a['x' ]` | malformed |

The current parser also accepts a leading dot (`.name`) and a dot before a bracket (`a.[0]`). They are not part of the syntax above and are untested. Do not rely on them.

From C++, `FMQJsonPath::GetParseError` explains why a path is malformed. These are the messages, each with the character offset at which the problem was found:

| Path | Message |
|---|---|
| (empty) | `path is empty` |
| `$` | `path has no segments at offset 1` |
| `a.` , `a..b` | `expected a field name after '.' at offset 2` |
| `a[` | `unterminated '[' at offset 1` |
| `data.items[0` | `unterminated '[' at offset 10` |
| `[-1]` | `negative array index is not allowed at offset 1` |
| `a[]` | `expected an integer index or a quoted key after '[' at offset 2` |
| `['abc` | `unterminated quote in '[' at offset 0` |
| `['ab'x]` | `expected ']' after quoted key at offset 5` |
| `[99999999999]` | `array index out of range at offset 1` |
| `a[0]b` | `expected '.' or '[' before 'b' at offset 4` |
| `]` | `unexpected ']' at offset 0` |

The Blueprint nodes and the Query Workbench do not show these messages. See the next section.

## What returns false

Every path node reports one of two outcomes: the path led to a value of the type the node reads (**True**, or **Found** = true), or it did not (**False**, or **Found** = false). **All of these give the same false result**, and nothing in Blueprint tells them apart:

- The path is **malformed**.
- A **field is missing**, or an index is past the end of the array.
- A step applies to the **wrong kind of value**: a key on an array, an index on an object, a step into a string or number.
- The path leads to a value, but of a **different type** from the one the node reads: `Get String Path` on a number, `Get Integer Path` on `1.5`.
- The value is `null` and the node reads a string, number, integer, bool, object or array. A null is not any of those.

On the false pin the output holds its empty value: nothing for a JSON Value, an empty string, an empty array, 0 for numbers, false for a bool.

To find out why a path fails, walk down it one step at a time with **Get JSON Path** and look at each intermediate value with **Get JSON Preview**, or select the field in the response tree of the Query Workbench ([Workbench](/docs/query/workbench/)) and use **Copy Path**, which always produces a valid path.

## Key case

Write every key in exactly the case the server sends. `data.player.name` and `data.Player.Name` are different paths.

What actually happens today: keys are matched by the engine's own JSON object, and in Unreal Engine 5.8 that lookup **ignores letter case**. `DATA.Player.NAME` resolves the member the server wrote as `data.player.name`. This is an engine implementation detail, not something this plugin promises. It may change with an engine upgrade, so do not depend on it. **Get JSON Field** and **Try Get Field** use the same lookup and behave the same way.

For the same reason, a document with two members whose names differ only by case, such as `{"Id": 1, "id": 2}`, keeps only one of them (the last) once parsed, and nothing reports the loss. Array indices are unaffected.

## No path for the root

There is no path that names the root itself. The empty string, `$` and `$.` are all malformed. If you want the whole document, use the JSON Value you already have, for example the result of **Get Query Data**. All the typed reads of a value in hand (**Try Get String**, **Try Get Number** and so on, see [Choosing an accessor](#choosing-an-accessor)) work on the root directly.

## The canonical form

`FMQJsonPath::ToCanonicalString` writes a path using only the forms above, and the text always parses back to exactly the steps it came from. This is what **Copy Path** in the Query Workbench produces (the Workbench's response tree shows it as the node's **Path**).

A key is written bare wherever it can be, and bracket-quoted (`['...']`) where it cannot:

| Key | Written as | Why |
|---|---|---|
| `name` | `name` | An ordinary key |
| `a b`, `it's`, `a\b`, `héllo`, `-1` | `a b`, `it's`, `a\b`, `héllo`, `-1` | Spaces, quotes, backslashes, `-` and non-ASCII letters are ordinary characters in a bare key |
| `0` | `0` | A key made of digits stays bare and reads back as the key `"0"`, not an index |
| `a.b` | `['a.b']` | Contains `.` |
| `[0]`, `a]` | `['[0]']`, `['a]']` | Contains `[` or `]` |
| (empty) | `['']` | An empty key cannot be bare |
| `$schema` as the **first** step | `['$schema']` | A `$` at the start of the path would be read as the root marker |
| `$schema` as a later step | `meta.$schema` | After a dot, `$` is an ordinary character |

Inside a quoted key a backslash is written before every `'` and every `\`. An array index is written `[n]`. A leading `$.` is dropped, and there is no dot before a leading bracket. For example, the steps `data`, `items`, index 0, `id` are written `data.items[0].id`, and the steps `a.b`, index 2 are written `['a.b'][2]`.

## Choosing an accessor

There are three families of nodes, each with a branching form and a pure form where that makes sense. See [Blueprint Nodes](/docs/query/blueprint-nodes/#modular-query--json--path) for every pin.

| Family | Nodes | Takes | Use it when |
|---|---|---|---|
| **Branching path nodes** | **Get JSON Path**, **Resolve JSON Path**, **Get String Path**, **Get Number Path**, **Get Integer Path**, **Get Integer64 Path**, **Get Bool Path**, **Get Object Path**, **Get Array Path** | A root value and a path | A miss changes what the graph does. The **False** exec pin reads as a branch, with no Branch node to wire |
| **Pure path nodes** | **Try Get JSON Path**, **Try Resolve JSON Path**, **Try Get String Path**, **Try Get Number Path**, **Try Get Integer Path**, **Try Get Integer64 Path**, **Try Get Bool Path**, **Try Get Object Path** | A root value and a path | A value is bound to a widget or used inside an expression, and the empty default is acceptable when it is absent. An exec pin there is pure friction |
| **Typed reads of a value in hand** | **Try Get String**, **Try Get Number**, **Try Get Integer**, **Try Get Integer64**, **Try Get Bool** | A JSON Value, no path | You already hold the exact value: a loop element, the result of a lookup |

Related single-step nodes, which take no path: **Get JSON Field** and **Try Get Field** (one field of an object, by exact name), **Get JSON Index** and **Try Get Index** (one element of an array). They are the way to read a key that contains dots without quoting.

| Situation | Use |
|---|---|
| Read one value and act differently when it is missing | Branching path node (`Get String Path`, ...) |
| Bind a text or number to a widget | Pure path node (`Try Get String Path`, ...) |
| Read the same path many times, in a loop or on Tick | `Make JSON Path` once into a variable, then `Resolve JSON Path` (branching) or `Try Resolve JSON Path` (pure), then a typed read of the result |
| Read a field of an element you already hold | A path node with a short path and the element as **Root**, or `Try Get Field` on the element |
| Loop over an array | `Get Array Path` (branching only), or `Get Array Items` on a value |
| List an object's keys | `Get Field Names` |
| Tell a missing field from a null field | `Get JSON Path`, then `Is Null`; see the [cookbook](#missing-versus-null) |

Performance: every node that takes a **Path** string parses the text on every call, and a pure node is evaluated again each time one of its outputs is read, so a value read three times parses the path three times. `Make JSON Path` followed by `Try Resolve JSON Path` parses once. There is no pure form of **Get Array Path**, because it would rebuild the whole array for every pin that reads it and on every iteration of a loop over it.

## Strictness

No type is converted into another, anywhere in the JSON nodes. A type mismatch is reported as a miss, not repaired.

| JSON value | String | Number | Integer | Integer64 | Bool |
|---|---|---|---|---|---|
| `"Alice"` | yes | no | no | no | no |
| `"42"` (a string of digits) | yes | **no** | no | no | no |
| `42` | **no** | yes | yes | yes | no |
| `42.5` | no | yes | **no** (fraction) | no | no |
| `42.0`, `1e3` | no | yes | yes (42, 1000) | yes | no |
| `3000000000` | no | yes | **no** (over 32 bits) | yes | no |
| `true` | **no** | no | no | no | yes |
| `1` | no | yes | yes | yes | **no** |
| `"true"` | yes | no | no | no | **no** |
| `null` | no | no | no | no | no |

Use **As String** when you want any value as text, and check **Is Null** and **Get JSON Type** when a field can be null or of several types.

## As String, Get JSON Preview and To JSON String

Three ways to turn a value into text, for three different jobs.

| Node | Job | Never use it for |
|---|---|---|
| **As String** | The value as data, for display or for passing on. Never shortened | Producing JSON text |
| **Get JSON Preview** | A short label for debugging and UI only | Parsing, storing or comparing the result |
| **To JSON String** | The value written back out as JSON text, optionally spread over indented lines | Showing a value to a player |

| Value | As String | Get JSON Preview | To JSON String |
|---|---|---|---|
| String `Alice` | `Alice` (no quotes) | `"Alice"` (in quotes; cut after 40 characters, then `...`) | `"Alice"` |
| Number `42` | `42` | `42` | `42` |
| Number `3.5` | `3.5` | `3.5` | `3.5` |
| Number `76561198000000001` | `76561198000000001` (every digit) | rounded to a float for display | `76561198000000001` (the digits it arrived with) |
| Boolean | `true` | `true` | `true` |
| Null | (empty) | `null` | `null` |
| Holds nothing | (empty) | `<none>` | (empty) |
| Object `{"a":1}` | `{"a":1}` | `{1 field}` | `{"a":1}`, or indented with **Pretty Print** |
| Array `[1,2,3]` | `[1,2,3]` | `[3 items]` | `[1,2,3]` |

**As String** gives a number its digits with no fraction for a whole number (`42`, never `42.000000`), and anything else as the shortest text that reads back as the same number. A number too large or too small for a float (`1e400`) comes out exactly as it was written. Because it writes the digits, it is also the way to show a 64-bit id without converting it.

## Integers and the Integer64 nodes

A parsed document keeps every number as the text it was written with, so 64-bit ids survive. The value as a float is worked out only when it is asked for.

- **Try Get Number** and **Get Number Path** return a float (a double). A whole number above 2^53 is rounded to the nearest float, so `76561198000000001` and `76561198000000000` become the same number.
- **Try Get Integer** and **Get Integer Path** return a 32-bit integer. They fail for a number that has a fractional part and for one outside roughly plus or minus 2.1 billion.
- **Try Get Integer64**, **Get Integer64 Path** and **Try Get Integer64 Path** return a 64-bit integer, exactly. They fail for a fractional number and for one outside the 64-bit range. Whole numbers written as `42.0` or `1e3` are accepted and exact.
- Ids and timestamps are often larger than 32 bits. Read them with the Integer64 nodes, or take them as text with **As String**.
- A number that is too large for a float (`1e400`) fails **Try Get Number**, and its text is still available from **As String**. A number too small for any float (`1e-400`) reads as 0.
- A number you build with **Make JSON Value From Number** has no digits to go back to, so **Try Get Integer64** accepts only whole values below 2^53 from it.

## Comparing JSON values

Two JSON Values are equal when they hold the same content, not merely when they are the same node. That is what the Blueprint array nodes **Contains**, **Find**, **Add Unique** and **Remove Item** compare on an array of JSON Values (for example the result of **Get Array Path**). The rules:

| Rule | Example |
|---|---|
| Two values that were never set are equal. An unset value is equal to nothing else: not null, not an empty string, not 0 | unset equals unset; unset does not equal `null` |
| The same node is equal to itself | |
| Objects are equal field by field, in any order. Field names are compared exactly, letter case included (`Id` and `id` are different fields), although a path lookup ignores case | `{"a":1,"b":2}` equals `{"b":2,"a":1}`; `{"Id":1}` does not equal `{"id":1}` |
| Arrays are equal element by element, in order | `[1,2]` does not equal `[2,1]` |
| Strings are equal when they match exactly, letter case included | `"A"` does not equal `"a"` |
| Numbers are equal by value, whatever the spelling | `1`, `1.0` and `1e0` are all equal, and equal to a number made with **Make JSON Value From Number** from 1.0 |
| A parsed number is compared by the digits it carries, not as a float, so a 64-bit id equals only itself | `76561198000000001` does not equal `76561198000000000`, although both round to the same float |
| A number is never equal to a string, a boolean or null | `1` does not equal `"1"`; `0` does not equal `false` |

An array of JSON Values built from different responses can therefore be searched and de-duplicated with the ordinary array nodes. Because the comparison walks the whole value, it costs time in proportion to its size; do not run it over large documents every frame.

## Cookbook

All recipes read a **State** from an **On Data** pin. Let `Doc` be **Get Query Data** of that state.

### Read a nested field

Goal: the player's name from `data.player.name`.

1. **Get String Path**. **Root** = `Doc`, **Path** = `data.player.name`.
2. **True**: use **Out Value**. **False**: show a placeholder.

For a widget binding use **Try Get String Path** with the same inputs and ignore **Found** when an empty text is acceptable.

### Loop over an array

Goal: do something for each entry of `data.items`.

1. **Get Array Path**. **Root** = `Doc`, **Path** = `data.items`.
2. **True**: connect **Out Value** to a **For Each Loop**. The array is built once, when the node runs.
3. Each **Array Element** is a JSON Value.

### Read a field from each array element

Goal: the `id` of every element of `data.items`.

1. **Get Array Path** as above, into a **For Each Loop**.
2. In the loop body: **Try Get Integer64 Path**. **Root** = the **Array Element**, **Path** = `id`. Use **Found** to skip elements without an id.

To parse the path once for the whole loop, put **Make JSON Path** (**Path** = `id`) before the loop into a variable and use **Try Resolve JSON Path** in the body, followed by **Try Get Integer64** on its **Return Value**.

For a single element by position use `data.items[0].id`.

### Read a key that contains a dot

Goal: the value of the key `a.b`.

- Quote it: **Get String Path** with **Path** = `['a.b']`. Nested: `data['v1.2'].name`.
- Or use **Get JSON Field** or **Try Get Field** with **Field Name** = `a.b`. A field name is used as given and is not parsed as a path, so no quoting is needed.

### Missing versus null

Goal: tell `{}` from `{"title": null}`.

The typed path nodes cannot: **Get String Path** with `data.player.title` returns **False** for a missing field and for a null field alike. Use the untyped lookup:

1. **Get JSON Path**. **Root** = `Doc`, **Path** = `data.player.title`.
2. **False**: the field is missing, the path is malformed, or a step led through the wrong kind of value.
3. **True**: the field exists. Connect **Out Value** to **Is Null**. True means the server sent `null`.

A JSON Value that holds nothing (**Is Valid (JSON Value)** is false) is not the same as a JSON `null`: `null`, `false`, `0` and an empty string are all valid values.
