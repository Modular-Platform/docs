---
# Generated from Plugins/ModularQuery/Docs/Guide/Quick_Start.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Quick Start"
description: "Define a query once, then choose it on a Blueprint node. The Query Workbench can create the definition from an API request for you."
---

Define a query once, then choose it on a Blueprint node. The Query Workbench can create the definition from an API request for you.

With the plugin enabled, this works in a Blueprint-only project. See [installation](/docs/query/#enable-the-plugin) if you have not enabled Modular Query yet.

## Create the query in the Workbench

Open **Tools > Modular Query > Query Workbench**. Leave the verb at **GET** and paste this URL:

```text
https://jsonplaceholder.typicode.com/users/1
```

Click **Generate > Query Definition...**, name the asset `MQ_GetUser`, and save it after reviewing the generated fields. You can generate the definition immediately.

**Send** is optional: use it to try the endpoint first. Its response appears as a JSON tree; select `name` to see its value and path in the Inspector.

<figure class="doc-preview">
<a href="/docs/images/query/Workbench_Get_User.png"><img src="/docs/images/query/Workbench_Get_User.png" alt="The actual Query Workbench fetching a user, showing the name field in its response tree and Inspector, with the Query Definition button at the bottom." width="1740" height="824" loading="lazy" /></a>
<figcaption>Try the endpoint here, then generate its Query Definition. Click the image to inspect the full-size editor capture.</figcaption>
</figure>

For this URL, the Workbench fills in:

| Field | Generated value |
|---|---|
| Verb | `GET` |
| Url Template | `https://jsonplaceholder.typicode.com/users/{UserId}` |
| Query Key Template | `Users`, `{UserId}` |

The request, cache key and defaults now live in the asset. `UserId` is the value each call supplies.

The example service belongs to a third party. Use your own endpoint in a real project. The Workbench can also generate a definition before you send a request.

## Use the definition in Blueprint

In an Actor that is placed in your level, or a Widget your game creates, open the Event Graph:

1. Add **Observe Query (Definition, Named Pins)**.
2. Select `MQ_GetUser` on **Definition**. The node becomes **Observe Query (MQ_GetUser)** and exposes **User Id** (the `UserId` parameter). Set it to `1`.
3. Connect **Event BeginPlay** (Actor) or **Event Construct** (Widget) to the node's exec input.

The query is configured. Press **Play** to run it. **On Data** gives you its state; connect that to whatever displays or uses the response in your game.

<figure class="doc-preview doc-preview--node">
<a href="/docs/images/query/Observe_Query_Definition.png"><img src="/docs/images/query/Observe_Query_Definition.png" alt="The actual Observe Query (MQ_GetUser) node, with MQ_GetUser selected and User Id set to 1." width="359" height="273" loading="lazy" /></a>
<figcaption>The query node reads its endpoint and cache key from MQ_GetUser. User Id is the value supplied by this call.</figcaption>
</figure>

## Try it in the browser

The website version of this guide includes an interactive Blueprint model. The query is already configured: change **User Id**, click **Run simulation**, and watch the output pins and sample widget. Run it again to see a cached result. The optional controls let you refresh or simulate a failure.

<modular-query-demo>
<p>The interactive example runs on the documentation website, using local sample data.</p>
</modular-query-demo>

For a quick visible result, read **State > Get Query Data > Try Get String Path**, with **Path** set to `name`, and pass that string to **Print String** from **On Data**. The example response contains `Leanne Graham`.

Use **On Loading** to show an initial loading state and **On Error** to display an error. Observers of the same key share the request and cached data. Observation ends when its owner is destroyed; use the handle's **Stop Observing** when you want to end it earlier.

For a one-off action, choose **Fetch Query (Definition, Named Pins)** with the same asset. Its result pins are **Completed** and **Failed**.

## Prefer to define it yourself?

Create a **Miscellaneous > Data Asset**, choose **Query Definition**, and name it `MQ_GetUser`. Fill in **Url Template** and **Query Key Template** with the values above; **Verb** already defaults to GET. Save it and use the same Blueprint node.

Headers, authentication, body templates and per-query cache options can be added when the endpoint needs them. They are covered in [Query Definitions](/docs/query/query-definitions/).

## Where to go next

- [Query Workbench](/docs/query/workbench/): inspect responses, copy JSON paths, and generate definitions for your own API.
- [Query Definitions](/docs/query/query-definitions/): reusable endpoints, parameters and defaults.
- [Concepts](/docs/query/concepts/): query keys, caching and refreshing.
- [Manual Blueprint Setup](/docs/query/manual-blueprint-setup/): optional raw-node wiring and a pasteable Fetch Query example.
- [C++ API](/docs/query/cpp-api/#building-requests-from-a-definition): use the same definition from code.

Current release: 0.1.0 beta, Unreal Engine 5.8, Win64. See [Limitations](/docs/query/limitations/) for the full support scope.
