---
# Generated from Plugins/ModularQuery/Docs/Guide/Manual_Blueprint_Setup.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Manual Blueprint Setup"
description: "This is the optional low-level route: construct the request directly in Blueprint, then move it into a Query Definition."
---

This is the optional low-level route: construct the request directly in Blueprint, then move it into a Query Definition. For the usual setup, start with [Quick Start](/docs/query/quick-start/), where the Workbench generates the definition and your graph chooses it on one query node.

After this page you have a widget that shows live data from a web API. You build it twice: first with the raw `Observe Query` node and a URL typed into it, then again the way you would in a real project, with a Query Definition asset. You also read values out of the JSON response, refresh the data, make a one-shot call with `Fetch Query`, and stop observing. It takes about ten minutes and uses Blueprints only.

The examples call `https://jsonplaceholder.typicode.com`, a free public test service that belongs to a third party and is used here only as an example. Its content may change, and it is not part of this plugin. Replace the URL with your own API whenever you like.

You need the plugin enabled (see [README](/docs/query/)) and a project where you can press Play.

The nodes only work while the game is running, including Play In Editor. There is no query client outside a running game, so a node that runs there fires its error pin with an `Aborted` error.

## What the server sends

`GET https://jsonplaceholder.typicode.com/users/1` answers with JSON like this (shortened):

```json
{
  "id": 1,
  "name": "Leanne Graham",
  "username": "Bret",
  "email": "Sincere@april.biz",
  "address": {
    "city": "Gwenborough",
    "geo": { "lat": "-37.3159", "lng": "81.1496" }
  },
  "company": { "name": "Romaguera-Crona" }
}
```

The plugin parses this into a **JSON Value** and keeps it in its cache. You read single values out of it with *path strings* such as `name` or `address.city`. [JSON Paths](/docs/query/json-paths/) lists the full syntax.

## Pass 1: the raw Observe Query node

### Build the widget

1. In the Content Browser, create a **Widget Blueprint** (parent class *User Widget*) named `WBP_UserCard`.
2. In the Designer, add a **Vertical Box** with three **Text Block** widgets. Rename them `NameText`, `EmailText` and `StatusText`, and tick **Is Variable** on each.

### Start observing

Open the Graph tab of `WBP_UserCard` and build this in the Event Graph.

1. Add an **Event Construct** node.
2. Right-click and add **Observe Query**. Choose the plain node, not one of the `(Definition)` or `(Table Row)` variants. Connect the exec output of **Event Construct** to the exec input of **Observe Query**.
3. Build the key, which is the name the plugin caches this data under:
   1. Add **Make Query Key From Segment** and set its **Segment** pin to `Users`.
   2. Add **Append Query Key Segment**. Connect the **Return Value** of the first node to its **Key** pin, and set its **Segment** pin to `1`.
   3. Connect the **Return Value** of **Append Query Key Segment** to the **Key** pin of **Observe Query**.

   The result is the key `Users/1`. You could also use **Make Query Key** with **Root** set to `Users` and a one-element **Segments** array.
4. Set the **Url** pin of **Observe Query** to `https://jsonplaceholder.typicode.com/users/1`.
5. Leave **Headers**, **Options**, **Verb** (`GET`), **Body** and **Content Type** as they are.
6. Drag from the **Handle** output pin and choose **Promote to Variable**. Name the variable `UserObserver`. You need it later for **Stop Observing**.

### Show the data

Wire the three output pins of **Observe Query**. Each pin carries a **State** output, a snapshot of the query at that moment.

**On Loading** shows a message while the first request is running:

1. Connect **On Loading** to a **Set Text** node whose target is `StatusText`. Set its **Text** to `Loading...`.

**On Data** fills in the card. It fires when data arrives:

1. Connect **On Data** to a **Set Text** node with target `NameText`.
2. Add **Get Query Data** and connect the **State** output of **On Data** to its **State** pin.
3. Add **Try Get String Path**. Connect the **Return Value** of **Get Query Data** to its **Root** pin and set its **Path** pin to `name`.
4. Connect the **Return Value** of **Try Get String Path** to the **Text** pin of **Set Text**. Unreal inserts a string-to-text conversion for you.
5. Connect the exec output of that **Set Text** to a second **Set Text** with target `EmailText`, and repeat steps 3 and 4 with another **Try Get String Path** whose **Path** is `email`. Reuse the same **Get Query Data** node for both.
6. Connect the exec output of the second **Set Text** to a third one with target `StatusText` and the text `Up to date`.

**On Error** reports a failure:

1. Connect **On Error** to a **Set Text** node with target `StatusText`.
2. Add **Get Query Error** and connect the **State** output of **On Error** to its **State** pin.
3. Add **Get Error Message**, connect the **Return Value** of **Get Query Error** to its **Error** pin, and connect its **Return Value** to the **Text** pin of **Set Text**.

### Put it on screen

In your Level Blueprint (or your HUD or Player Controller):

1. **Event BeginPlay** > **Create Widget** (class `WBP_UserCard`) > **Add to Viewport**.

Press Play. `StatusText` shows `Loading...`, then the name and email appear. You have a working query.

### The three pins of an Observe node

Each pin fires on a specific change. The rule is the same for all Observe nodes (raw, Definition, Table Row and Named Pins).

| Pin | Fires when |
|---|---|
| **On Loading** | A fetch is under way and there is no data to show. It fires when the query enters that state, so it is the pin for a full-screen spinner. That is the first load, and also a later attempt at a query that still has nothing, such as a retry button pressed or a screen opened again after a failed first load. It does not fire again for the automatic retries inside one fetch, and it does not fire when there is data, however old, because that is a background refresh. |
| **On Data** | The query has data and that data is new to this node: once immediately if data is already cached, and again each time a fetch brings fresh data. |
| **On Error** | A fetch has ended in failure, which means after any automatic retries. It fires again every time a later fetch fails, so a server that stays down keeps telling you. A node that starts observing a query whose last fetch already failed, and which is not being fetched at that moment, gets it at once. It does not fire for an old error while a new attempt is still under way; only if that attempt ends in failure too. |

More than one pin can fire for one update. A background refresh that fails while data is on screen fires **On Error**, and the old data is still in `State`, so check **Has Data** before you clear the screen.

What you see in practice:

| Situation | Pins that fire |
|---|---|
| First request, nothing cached | **On Loading**, then **On Data** (or **On Error**) |
| Cached and still fresh | **On Data** immediately |
| Cached but stale (Refetch On Observe on, the default) | **On Data** immediately with the old data, then **On Data** again when the refresh arrives (or **On Error** if it fails) |
| Refresh fails over data on screen | **On Error** only |
| Server is down (default: 2 retries) | **On Loading** once, then **On Error** once after the third failed attempt |
| The screen is opened again, or you call **Refetch Query**, after that failure | **On Loading** again, then **On Data** (or **On Error**) |
| You call **Invalidate Query** | No pin when the request starts, **On Data** when the new data arrives |

If the node cannot start at all, **On Error** fires once and the node stops. That happens for an empty **Key**, and for a node running outside a game. A Definition node stops the same way when the definition is not set or a placeholder has no value. A node never silently does nothing. The one problem that does not stop a Definition node is a missing auth token: see [Authentication](/docs/query/authentication/).

### Read values with a JSON path node

`Try Get String Path` is one of a family. The names follow one rule:

- `Try Get ...` nodes are **pure**. They have no exec pins and give you a value plus a **Found** output. Use them when the value feeds a widget and an empty default is acceptable.
- `Get ...` nodes have exec pins. **Get String Path** has **True** and **False** exec outputs, so a missing value changes what the graph does. Its value arrives on **Out Value**.

For the user JSON above:

| Path | Node | Result |
|---|---|---|
| `name` | **Try Get String Path** | `Leanne Graham` |
| `address.city` | **Try Get String Path** | `Gwenborough` |
| `address.geo.lat` | **Try Get String Path** | `-37.3159` (the service sends this number as a string) |
| `company.name` | **Try Get String Path** | `Romaguera-Crona` |
| `id` | **Try Get Integer Path** | `1` |

Typed nodes exist for strings, numbers, integers, 64-bit integers, booleans, objects and arrays. Use the 64-bit nodes for large ids, because a normal number loses digits above 2^53. A missing field, a wrong type and a malformed path all report "not found" and never raise a Blueprint error. Write each key in exactly the case the server sends it; the plugin does not promise case-insensitive matching. The Workbench can copy a correct path for you: see [Workbench](/docs/query/workbench/).

### Refresh the data

Add a **Button** named `ReloadButton` to the widget (tick **Is Variable**) and add its **On Clicked** event:

1. Connect **On Clicked** to **Invalidate Query**.
2. Add **Make Query Key From Segment** with **Segment** `Users` and connect it to the **Key** pin. Leave **Mode** at `Prefix`.

**Invalidate Query** marks the cached data as out of date. Because your widget is observing it, the plugin sends a new request at once. The old data stays on screen, and **On Data** fires when the new data arrives. **On Loading** does not fire, because there was data to show. With `Prefix` mode the key `Users` also covers `Users/1`, `Users/2` and every other key that starts with `Users`. Set **Mode** to `Exact` to affect only that one key.

Do not connect **Invalidate Query** to the **On Error** pin of the same query. If the server keeps failing, it would fetch, fail and invalidate again without end.

### Stop observing

Observing ends on its own when the object that owns the node is destroyed. For a widget, that happens after it has been removed and garbage collected, which can be some frames later. To end it exactly when the screen closes:

1. Add an **Event Destruct** node.
2. Add **Stop Observing**, set its target to the `UserObserver` variable, and connect **Event Destruct** to it.

After **Stop Observing**, none of the node's pins fires again. Other widgets observing the same key are not affected, and the cached data stays in memory for a while (see *Cache Time* in [Concepts](/docs/query/concepts/)).

## Pass 2: a Query Definition asset

The raw node puts the URL in your graph. If the same endpoint appears in ten graphs, you change ten places when the URL changes. A **Query Definition** describes the endpoint once, as an asset, with `{Placeholders}` for the parts that vary. Graphs supply only the values.

### Create the asset

A Query Definition is a Data Asset subclass, and the plugin has no dedicated entry in the Content Browser menu. Create it like any Data Asset:

1. In the Content Browser, right-click an empty area (or use the **Add** button) and choose **Miscellaneous > Data Asset**.
2. In the dialog *Pick Class For Data Asset Instance*, choose **Query Definition** and confirm.
3. Name the asset `MQ_GetUser` and double-click it to open it.

You can also create one from a request you have already tried: the Query Workbench has a **Generate > Query Definition** button. See [Workbench](/docs/query/workbench/).

### Fill it in

The asset shows two groups of settings, *Request* and *Cache*. Set these:

| Setting | Value |
|---|---|
| **Verb** | `GET` |
| **Url Template** | `https://jsonplaceholder.typicode.com/users/{UserId}` |
| **Header Templates** | Optional. Add one entry with key `Accept` and value `application/json`. |
| **Query Key Template** | Two entries: `Users` and `{UserId}` |
| **Override Options** | Leave unticked. The project's Default Options apply. |

Notes on these fields:

- `{UserId}` is a placeholder. Its value comes from the node that uses the asset. The value is percent-encoded when it goes into the URL, so a value can never add a path segment or a query parameter of its own.
- The key `Users`, `{UserId}` becomes `Users/1` when `UserId` is `1`. Putting the general part first means that invalidating `Users` also refreshes every user.
- If you set **Base Url** in **Project Settings > Plugins > Modular Query** to `https://jsonplaceholder.typicode.com`, you can write the template as `/users/{UserId}`. A template that starts with `http://` or `https://` is used as it is.
- The Details panel shows the setting as **Url Template**. Validation messages call it *URL Template*. They are the same field.

Save the asset. To check it, right-click it in the Content Browser and choose **Validate Assets**. The engine's Data Validation plugin, which is enabled by default, also checks assets when you save them. Validation reports an empty Url Template or Query Key Template, and a Verb that is not an HTTP method, as errors. It warns about literal values in places where credentials usually go (see [Authentication](/docs/query/authentication/)), and about a URL placeholder that the Query Key Template does not use (see [Query Definitions](/docs/query/query-definitions/)).

### Use it in the widget

Replace the raw node:

1. Delete **Observe Query** and its key nodes.
2. Add **Observe Query (Definition, Named Pins)** and connect **Event Construct** to it.
3. Use the asset picker on its **Definition** pin to choose `MQ_GetUser`. The node title changes to `Observe Query (MQ_GetUser)` and a text pin named **UserId** appears.
4. Type `1` into **UserId**, or connect a string variable.
5. Connect **On Loading**, **On Data** and **On Error** to the same logic as before. Promote **Handle** to a variable again, and change the type of the `UserObserver` variable from pass 1 to match: this node's handle is of type **Observe Query Handle (Definition or Table Row)**, and the raw **Observe Query** node's is **Observe Query Handle**. The two are different types, and **Stop Observing** exists for each.

The graph reads exactly as in pass 1. The Reload button works unchanged, because the definition produces the key `Users/1` and `Invalidate Query` with `Users` covers it. To invalidate exactly this query without building the key by hand, use **Invalidate Query Definition** with the same definition and a **Params** value.

The **Named Pins** node gives each placeholder its own pin and checks the definition when the Blueprint compiles. If you later add or remove a placeholder in the asset, even while the Blueprint was closed, the Blueprint stops compiling and the message lists what changed, until you right-click the node and choose **Refresh Node**. See [Limitations](/docs/query/limitations/) for the two shapes this node can take.

The plain **Observe Query (Definition)** node does the same job with a **Params** pin instead of named pins. Use it when the definition is chosen while the game runs. Fill **Params** with **Set Query Param** (**Name** `UserId`, **Value** `1`). Chain several of them for several placeholders.

What the definition node adds over the raw node:

- The key, URL, headers, body and cache settings come from the asset, so graphs stay free of strings.
- The request is rebuilt from the asset before every send, retries included, so a changed auth token is picked up without recreating the node.
- A missing placeholder value is reported on **On Error** with the name of the placeholder, instead of silently requesting a wrong URL.
- It works with `{AuthToken}`; the raw node does not.

## One-shot calls with Fetch Query

**Observe Query** is for data that a screen keeps showing. **Fetch Query** is for something that happens once: a login, a purchase, a save. It sends one request and fires **Completed** or **Failed**, exactly once.

This example posts to the test service from a button:

1. Connect a button's **On Clicked** to **Fetch Query**.
2. Set **Key** with **Make Query Key From Segment**, **Segment** `CreatePost`. For verbs other than GET and HEAD the key only labels the result.
3. Set **Url** to `https://jsonplaceholder.typicode.com/posts`, **Verb** to `POST`, and **Body** to:

   ```json
   {"title":"hello","body":"world","userId":1}
   ```

   Leave **Content Type** at `application/json`.
4. Connect **Completed** to **Try Get Integer Path** (**Root** from **Get Query Data** on the **State**, **Path** `id`) and print the result with **Print String**. The test service answers with the data you sent plus an `id`.
5. Connect **Failed** to **Print String** with **Get Error Message** on the error from **Get Query Error**.

The finished graph, ready to paste. Copy the text below (on the documentation website, the **Copy nodes** button), press Ctrl+V in your Event Graph, and connect your button's **On Clicked** to the exec input of **Fetch Query**.

```blueprint title="Fetch Query: POST, then print the new id or the error" height=420
Begin Object Class=/Script/BlueprintGraph.K2Node_CallFunction Name="K2Node_CallFunction_3" ExportPath="/Script/BlueprintGraph.K2Node_CallFunction'/Game/MQManualTest/BP_MQDocsSnippets.BP_MQDocsSnippets:EventGraph.K2Node_CallFunction_3'"
   bDefaultsToPureFunc=True
   FunctionReference=(MemberParent="/Script/CoreUObject.Class'/Script/ModularQuery.MQQueryLibrary'",MemberName="MakeQueryKeyFromSegment")
   NodePosX=280
   NodeGuid=01F23762433D2798877F7ABFFA8C9E05
   CustomProperties Pin (PinId=738D87F248ACCB371337EFBD448CCBB5,PinName="self",PinFriendlyName=NSLOCTEXT("K2Node", "Target", "Target"),PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/ModularQuery.MQQueryLibrary'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultObject="/Script/ModularQuery.Default__MQQueryLibrary",PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=3675A5F342043F5EF69C6AA02BC7A175,PinName="Segment",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="CreatePost",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=BFA5184F47EC50B72AA5DCA627E0A1E4,PinName="ReturnValue",Direction="EGPD_Output",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQKey'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_AsyncAction_1 A4B52C1F4DCF6F057FDB8F9D47FA4EB8,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
End Object
Begin Object Class=/Script/BlueprintGraph.K2Node_AsyncAction Name="K2Node_AsyncAction_1" ExportPath="/Script/BlueprintGraph.K2Node_AsyncAction'/Game/MQManualTest/BP_MQDocsSnippets.BP_MQDocsSnippets:EventGraph.K2Node_AsyncAction_1'"
   ProxyFactoryFunctionName="FetchQuery"
   ProxyFactoryClass="/Script/CoreUObject.Class'/Script/ModularQuery.MQFetchQueryAction'"
   ProxyClass="/Script/CoreUObject.Class'/Script/ModularQuery.MQFetchQueryAction'"
   NodePosX=630
   NodeGuid=C31245394021078703F111A366143989
   CustomProperties Pin (PinId=805A9996406C81F9EFF1D998EEF18382,PinName="execute",PinType.PinCategory="exec",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=EA7A46014901E282996285B7A0B8234C,PinName="then",Direction="EGPD_Output",PinType.PinCategory="exec",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=C93C5F7D48302CF3D81B9F96735F1698,PinName="Completed",PinFriendlyName=NSLOCTEXT("UObjectDisplayNames", "MQFetchQueryAction:Completed", "Completed"),PinToolTip="Fires once when the node has data to give you: its own request succeeded, or the data came\nfrom the cache without a request - State\'s From Cache is then true. Data from the cache\ncounts even if an earlier, separate refetch of that query had failed. The data is on State;\nread it with Get Query Data. A successful answer with an empty body gives data that is JSON\nnull.",Direction="EGPD_Output",PinType.PinCategory="exec",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_7 95E066F04BB0FAE836DBF8A603E67D8E,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=342E099F48EF94FBC1EB75A8871077B9,PinName="Failed",PinFriendlyName=NSLOCTEXT("UObjectDisplayNames", "MQFetchQueryAction:Failed", "Failed"),PinToolTip="Fires once when this node\'s own request failed - after any automatic retries - or could not\nbe sent at all, or was cancelled with Cancel Query Fetch before there was data to hand over.\nIn that last case the error is of kind Cancelled if the query had never finished a fetch, or\nthe error of the query\'s last failed fetch if it had one and still has no data. The reason\nis in State\'s Error; read it with Get Query Error.",Direction="EGPD_Output",PinType.PinCategory="exec",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_10 E8A1C97A4EA8F7C3ACB97799E750E576,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=94568D7744ABB00406DCC1BE95471F06,PinName="State",PinToolTip="State\nQuery State Structure (by ref)\n\nThe result: the data on Completed, the error on Failed. Read it with Get Query Data, Get Query Error and the other Modular Query State nodes.",Direction="EGPD_Output",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQQueryState'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=True,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_4 776946F8424051AC026E3492B7B6360D,K2Node_CallFunction_8 355EB38840C85064DAF6829A3AFAB00F,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=F65427C74659BA36727DD1A2B789B438,PinName="WorldContextObject",PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/CoreUObject.Object'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=A4B52C1F4DCF6F057FDB8F9D47FA4EB8,PinName="Key",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQKey'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_3 BFA5184F47EC50B72AA5DCA627E0A1E4,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=10C89BA942BA6F51890415BF9EB24572,PinName="Url",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="https://jsonplaceholder.typicode.com/posts",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=166A26244D729379EEBF8BBB8F09F956,PinName="Headers",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(TerminalCategory="string"),PinType.ContainerType=Map,PinType.bIsReference=True,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=True,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=8E90C60E417861ACB4BC2AA51C7885BB,PinName="Options",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQQueryOptions'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=B6165998481984CFB9C2FCB8F1AC52DC,PinName="Verb",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="POST",AutogeneratedDefaultValue="GET",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=8E5C81F84891A808B455359ED161FD28,PinName="Body",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="{\"title\":\"hello\",\"body\":\"world\",\"userId\":1}",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=0D26032A44DCADED427EF7BDBC3C2A34,PinName="ContentType",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="application/json",AutogeneratedDefaultValue="application/json",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
End Object
Begin Object Class=/Script/BlueprintGraph.K2Node_CallFunction Name="K2Node_CallFunction_4" ExportPath="/Script/BlueprintGraph.K2Node_CallFunction'/Game/MQManualTest/BP_MQDocsSnippets.BP_MQDocsSnippets:EventGraph.K2Node_CallFunction_4'"
   bDefaultsToPureFunc=True
   FunctionReference=(MemberParent="/Script/CoreUObject.Class'/Script/ModularQuery.MQQueryLibrary'",MemberName="GetQueryData")
   NodePosX=930
   NodePosY=198
   NodeGuid=F8E4E32D4DE164962610DB8FEBC19EDD
   CustomProperties Pin (PinId=422BB09C40B74D72171E92A0BA7F74F5,PinName="self",PinFriendlyName=NSLOCTEXT("K2Node", "Target", "Target"),PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/ModularQuery.MQQueryLibrary'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultObject="/Script/ModularQuery.Default__MQQueryLibrary",PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=776946F8424051AC026E3492B7B6360D,PinName="State",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQQueryState'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=True,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_AsyncAction_1 94568D7744ABB00406DCC1BE95471F06,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=True,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=D98F968E40743AA5628F64A4DBF87A3E,PinName="ReturnValue",Direction="EGPD_Output",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQJsonValue'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_5 4B908398424F19AB6152C1931F515CA7,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
End Object
Begin Object Class=/Script/BlueprintGraph.K2Node_CallFunction Name="K2Node_CallFunction_5" ExportPath="/Script/BlueprintGraph.K2Node_CallFunction'/Game/MQManualTest/BP_MQDocsSnippets.BP_MQDocsSnippets:EventGraph.K2Node_CallFunction_5'"
   bDefaultsToPureFunc=True
   FunctionReference=(MemberParent="/Script/CoreUObject.Class'/Script/ModularQuery.MQJsonLibrary'",MemberName="TryGetIntegerPathPure")
   NodePosX=1280
   NodePosY=198
   NodeGuid=485D56444DA26E5760216B800DF7313D
   CustomProperties Pin (PinId=68AEC70E4AD522A46CA2A5BCF696D2D2,PinName="self",PinFriendlyName=NSLOCTEXT("K2Node", "Target", "Target"),PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/ModularQuery.MQJsonLibrary'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultObject="/Script/ModularQuery.Default__MQJsonLibrary",PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=4B908398424F19AB6152C1931F515CA7,PinName="Root",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQJsonValue'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=True,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_4 D98F968E40743AA5628F64A4DBF87A3E,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=True,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=477840DC4C14D86D644908B8741DB21C,PinName="Path",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="id",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=E8502021442DB887CE1DD4AE6257400F,PinName="bFound",Direction="EGPD_Output",PinType.PinCategory="bool",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="false",AutogeneratedDefaultValue="false",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=DE2279014CB98F973038C3BC88D59C44,PinName="ReturnValue",Direction="EGPD_Output",PinType.PinCategory="int",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="0",AutogeneratedDefaultValue="0",LinkedTo=(K2Node_CallFunction_6 9C737A4C41F2FD2479AB75ABC20F6744,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
End Object
Begin Object Class=/Script/BlueprintGraph.K2Node_CallFunction Name="K2Node_CallFunction_6" ExportPath="/Script/BlueprintGraph.K2Node_CallFunction'/Game/MQManualTest/BP_MQDocsSnippets.BP_MQDocsSnippets:EventGraph.K2Node_CallFunction_6'"
   bDefaultsToPureFunc=True
   FunctionReference=(MemberParent="/Script/CoreUObject.Class'/Script/Engine.KismetStringLibrary'",MemberName="Conv_IntToString")
   NodePosX=1630
   NodePosY=513
   NodeGuid=107940494964252767EE72949E07BB54
   CustomProperties Pin (PinId=E6D3BC554CC3D485EB108CAD1B3A510E,PinName="self",PinFriendlyName=NSLOCTEXT("K2Node", "Target", "Target"),PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/Engine.KismetStringLibrary'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultObject="/Script/Engine.Default__KismetStringLibrary",PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=9C737A4C41F2FD2479AB75ABC20F6744,PinName="InInt",PinType.PinCategory="int",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="0",AutogeneratedDefaultValue="0",LinkedTo=(K2Node_CallFunction_5 DE2279014CB98F973038C3BC88D59C44,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=BA45DA774E18411C8D1369ACF8089898,PinName="ReturnValue",Direction="EGPD_Output",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_7 0462F4CA4AC3BB5F88FDD891C414116D,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
End Object
Begin Object Class=/Script/BlueprintGraph.K2Node_CallFunction Name="K2Node_CallFunction_7" ExportPath="/Script/BlueprintGraph.K2Node_CallFunction'/Game/MQManualTest/BP_MQDocsSnippets.BP_MQDocsSnippets:EventGraph.K2Node_CallFunction_7'"
   FunctionReference=(MemberParent="/Script/CoreUObject.Class'/Script/Engine.KismetSystemLibrary'",MemberName="PrintString")
   NodePosX=1980
   NodePosY=256
   AdvancedPinDisplay=Hidden
   EnabledState=DevelopmentOnly
   NodeGuid=AFFA267B400EBF25E7095697032A00F4
   CustomProperties Pin (PinId=95E066F04BB0FAE836DBF8A603E67D8E,PinName="execute",PinType.PinCategory="exec",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_AsyncAction_1 C93C5F7D48302CF3D81B9F96735F1698,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=BCFF59B44837452F09EADFB7724A3081,PinName="then",Direction="EGPD_Output",PinType.PinCategory="exec",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=E1B176C3473E91DBBD04D295EAE3606B,PinName="self",PinFriendlyName=NSLOCTEXT("K2Node", "Target", "Target"),PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/Engine.KismetSystemLibrary'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultObject="/Script/Engine.Default__KismetSystemLibrary",PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=0FF3D72D431BBBBEFFDDCA8EFF8DF3E2,PinName="WorldContextObject",PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/CoreUObject.Object'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=0462F4CA4AC3BB5F88FDD891C414116D,PinName="InString",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="Hello",AutogeneratedDefaultValue="Hello",LinkedTo=(K2Node_CallFunction_6 BA45DA774E18411C8D1369ACF8089898,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=465F811F4160E257E98B44A03D24D305,PinName="bPrintToScreen",PinType.PinCategory="bool",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="true",AutogeneratedDefaultValue="true",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
   CustomProperties Pin (PinId=484A5323412123E411D0449EF2656799,PinName="bPrintToLog",PinType.PinCategory="bool",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="true",AutogeneratedDefaultValue="true",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
   CustomProperties Pin (PinId=7686450041C4EDB6275CBF83A957DD1D,PinName="TextColor",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/CoreUObject.LinearColor'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="(R=0.000000,G=0.660000,B=1.000000,A=1.000000)",AutogeneratedDefaultValue="(R=0.000000,G=0.660000,B=1.000000,A=1.000000)",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
   CustomProperties Pin (PinId=0DD8E0F14F7FC1DDA9C3C29C0AF28D33,PinName="Duration",PinType.PinCategory="real",PinType.PinSubCategory="float",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="2.000000",AutogeneratedDefaultValue="2.000000",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
   CustomProperties Pin (PinId=10786A2845E05EAE197FE390D44EC510,PinName="Key",PinType.PinCategory="name",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="None",AutogeneratedDefaultValue="None",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
End Object
Begin Object Class=/Script/BlueprintGraph.K2Node_CallFunction Name="K2Node_CallFunction_8" ExportPath="/Script/BlueprintGraph.K2Node_CallFunction'/Game/MQManualTest/BP_MQDocsSnippets.BP_MQDocsSnippets:EventGraph.K2Node_CallFunction_8'"
   bDefaultsToPureFunc=True
   FunctionReference=(MemberParent="/Script/CoreUObject.Class'/Script/ModularQuery.MQQueryLibrary'",MemberName="GetQueryError")
   NodePosX=930
   NodeGuid=955F22B54D9297E8C0BA459EDB5B78E1
   CustomProperties Pin (PinId=309C03F94DC8168A2450219DBC82E297,PinName="self",PinFriendlyName=NSLOCTEXT("K2Node", "Target", "Target"),PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/ModularQuery.MQQueryLibrary'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultObject="/Script/ModularQuery.Default__MQQueryLibrary",PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=355EB38840C85064DAF6829A3AFAB00F,PinName="State",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQQueryState'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=True,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_AsyncAction_1 94568D7744ABB00406DCC1BE95471F06,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=True,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=1A8050574A1BB530B015ED9A9A29BA2D,PinName="ReturnValue",Direction="EGPD_Output",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQError'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_9 49B5066444E54EBCF34D68B339E2B14D,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
End Object
Begin Object Class=/Script/BlueprintGraph.K2Node_CallFunction Name="K2Node_CallFunction_9" ExportPath="/Script/BlueprintGraph.K2Node_CallFunction'/Game/MQManualTest/BP_MQDocsSnippets.BP_MQDocsSnippets:EventGraph.K2Node_CallFunction_9'"
   bDefaultsToPureFunc=True
   FunctionReference=(MemberParent="/Script/CoreUObject.Class'/Script/ModularQuery.MQQueryLibrary'",MemberName="GetErrorMessage")
   NodePosX=1280
   NodePosY=414
   NodeGuid=847CAFF1454891D0ECB28F89AC24FFFC
   CustomProperties Pin (PinId=145A67354A0953179B54CA81E8F747BF,PinName="self",PinFriendlyName=NSLOCTEXT("K2Node", "Target", "Target"),PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/ModularQuery.MQQueryLibrary'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultObject="/Script/ModularQuery.Default__MQQueryLibrary",PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=49B5066444E54EBCF34D68B339E2B14D,PinName="Error",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/ModularQuery.MQError'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=True,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_8 1A8050574A1BB530B015ED9A9A29BA2D,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=True,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=F041BB56489F461789EDD9A707BF5CBF,PinName="ReturnValue",Direction="EGPD_Output",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_CallFunction_10 5D9DDF634A7C187F918852B35800A79D,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
End Object
Begin Object Class=/Script/BlueprintGraph.K2Node_CallFunction Name="K2Node_CallFunction_10" ExportPath="/Script/BlueprintGraph.K2Node_CallFunction'/Game/MQManualTest/BP_MQDocsSnippets.BP_MQDocsSnippets:EventGraph.K2Node_CallFunction_10'"
   FunctionReference=(MemberParent="/Script/CoreUObject.Class'/Script/Engine.KismetSystemLibrary'",MemberName="PrintString")
   NodePosX=1630
   NodePosY=207
   AdvancedPinDisplay=Hidden
   EnabledState=DevelopmentOnly
   NodeGuid=48394B4E416A5B9B538AAEA1956C0C9C
   CustomProperties Pin (PinId=E8A1C97A4EA8F7C3ACB97799E750E576,PinName="execute",PinType.PinCategory="exec",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,LinkedTo=(K2Node_AsyncAction_1 342E099F48EF94FBC1EB75A8871077B9,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=87221C284D030EEC9EF59FA3AF0F2CC0,PinName="then",Direction="EGPD_Output",PinType.PinCategory="exec",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=06CD7FB141DA62B20FCBF9891AF8241B,PinName="self",PinFriendlyName=NSLOCTEXT("K2Node", "Target", "Target"),PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/Engine.KismetSystemLibrary'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultObject="/Script/Engine.Default__KismetSystemLibrary",PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=951019F84CD46EDE681C58A1C6DA4F8E,PinName="WorldContextObject",PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/CoreUObject.Object'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,PersistentGuid=00000000000000000000000000000000,bHidden=True,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=5D9DDF634A7C187F918852B35800A79D,PinName="InString",PinType.PinCategory="string",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="Hello",AutogeneratedDefaultValue="Hello",LinkedTo=(K2Node_CallFunction_9 F041BB56489F461789EDD9A707BF5CBF,),PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)
   CustomProperties Pin (PinId=486F2254434DB24361B4DABAFC32453D,PinName="bPrintToScreen",PinType.PinCategory="bool",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="true",AutogeneratedDefaultValue="true",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
   CustomProperties Pin (PinId=C54C736746D87787364522B48DEF2C0D,PinName="bPrintToLog",PinType.PinCategory="bool",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="true",AutogeneratedDefaultValue="true",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
   CustomProperties Pin (PinId=D6800947415EBD20643043BD29AC1331,PinName="TextColor",PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/CoreUObject.LinearColor'",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="(R=0.000000,G=0.660000,B=1.000000,A=1.000000)",AutogeneratedDefaultValue="(R=0.000000,G=0.660000,B=1.000000,A=1.000000)",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
   CustomProperties Pin (PinId=1BE9C06A42593986AAB2D1BD59286C57,PinName="Duration",PinType.PinCategory="real",PinType.PinSubCategory="float",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="2.000000",AutogeneratedDefaultValue="2.000000",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
   CustomProperties Pin (PinId=304A44C44FC3ED90F7C63587EE1D9427,PinName="Key",PinType.PinCategory="name",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=True,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PinType.bSerializeAsSinglePrecisionFloat=False,DefaultValue="None",AutogeneratedDefaultValue="None",PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=True,bOrphanedPin=False,)
End Object
```

The pins behave like this:

- The output exec pin of **Fetch Query** runs first, and **Completed** or **Failed** always fires later, even when the answer comes from the cache and even when the node could not start (an empty key, no running game, or for a Definition node an unset definition, a missing parameter or a missing auth token). The result never arrives in the middle of the node.
- **Completed** fires when the node has data to give you: its own request succeeded, or the data came from the cache (**From Cache** on the state is then true). Data from the cache counts even if an earlier, separate refetch of that query had failed. **Failed** fires when the node's own request failed, could not be sent, or was cancelled before there was any data. If the owner object is destroyed before the answer arrives, neither fires.
- With **GET** or **HEAD**, **Fetch Query** reads through the cache: fresh data under the same key is returned without a request, data that has aged or been invalidated is fetched again first, and calls for the same key at the same time share one request.
- With any other verb, such as the `POST` above, it is a plain call. It always sends its own request, never retries it automatically, and neither reads nor writes the cache. Running the node twice sends two POSTs.

There are matching **Fetch Query (Definition)**, **Fetch Query (Table Row)** and Named Pins versions that take a Query Definition instead of a URL.

## Where to go next

- [Concepts](/docs/query/concepts/) explains keys, Stale Time and Cache Time, retries and error kinds. Read it before you choose keys for a real project.
- [Authentication](/docs/query/authentication/) shows how to send a token with `{AuthToken}`.
- [Workbench](/docs/query/workbench/) shows how to explore an API and generate a Query Definition from a request.
- [Blueprint Nodes](/docs/query/blueprint-nodes/), [Query Definitions](/docs/query/query-definitions/) and [JSON Paths](/docs/query/json-paths/) are the references for the nodes, the assets and the path syntax used on this page.
