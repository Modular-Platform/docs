---
# Generated from Plugins/ModularQuery/Docs/Guide/Cpp_API.md by scripts/sync-content.mjs - edit the source, not this file.
title: "C++ API"
description: "Everything the Blueprint nodes do is available from C++ through the Query Client, a game instance subsystem that holds the cache, and a handful of plain structs."
---

Everything the Blueprint nodes do is available from C++ through the Query Client, a game instance subsystem that holds the cache, and a handful of plain structs. This page covers adding the module, observing and fetching, controlling the cache, building requests from definitions, writing a transport, testing game code with the fake transport, and the threading rules.

See also: [Blueprint Nodes](/docs/query/blueprint-nodes/), [Query Definitions](/docs/query/query-definitions/), [Authentication](/docs/query/authentication/), [JSON Paths](/docs/query/json-paths/).

## Contents

- [Adding the module](#adding-the-module)
- [Getting the client](#getting-the-client)
- [The request and the state](#the-request-and-the-state)
- [AddObserver and RemoveObserver](#addobserver-and-removeobserver)
- [FetchOnce](#fetchonce)
- [Controlling the cache](#controlling-the-cache)
- [Building requests from a definition](#building-requests-from-a-definition)
- [Implementing IMQTransport](#implementing-imqtransport)
- [Testing game code with FMQFakeTransport](#testing-game-code-with-fmqfaketransport)
- [Authentication](#authentication)
- [Threading rules](#threading-rules)
- [FMQJsonValue basics](#fmqjsonvalue-basics)

## Adding the module

In your module's `*.Build.cs`:

```csharp
PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "ModularQuery" });
```

`ModularQuery` makes `Json` and `HTTP` available to your module as well; its public headers include their headers. `Core/MQSettings.h` includes `Engine/DeveloperSettings.h`, and `DeveloperSettings` is a private dependency of the plugin, so a module that includes that one header also needs:

```csharp
PrivateDependencyModuleNames.Add("DeveloperSettings");
```

In your `.uproject`, or in your plugin's `.uplugin`:

```json
"Plugins": [
    { "Name": "ModularQuery", "Enabled": true }
]
```

Headers are included relative to the plugin's `Public` folder: `#include "Core/MQQueryClient.h"`. The plugin's modules are restricted to Win64; see [Limitations](/docs/query/limitations/).

| Header | Declares |
|---|---|
| `Core/MQQueryClient.h` | `UMQQueryClient`, `FMQQueryRequest`, `FMQQueryDebugInfo`, `EMQInvalidateMode`, `FMQQueryStateDelegate`, `FMQObserverId` |
| `Core/MQQueryState.h` | `FMQQueryState` |
| `Core/MQTypes.h` | `FMQError`, `FMQQueryOptions`, `EMQStatus`, `EMQFetchStatus`, `EMQErrorKind`, `MQHttpVerb` |
| `Core/MQKey.h` | `FMQKey` |
| `Core/MQTemplate.h` | `FMQQueryParams`, `MQTemplate::Resolve` and friends |
| `Core/MQQueryDefinition.h`, `Core/MQQueryDefinitionData.h`, `Core/MQQueryDefinitionRef.h` | `UMQQueryDefinition`, `FMQQueryDefinitionData`, `FMQQueryDefinitionRef` |
| `Core/MQSettings.h` | `UMQSettings` |
| `Json/MQJsonValue.h`, `Json/MQJsonPath.h` | `FMQJsonValue`, `FMQJsonPath` |
| `Transport/MQTransport.h`, `Transport/MQFakeTransport.h`, `Transport/MQHttpTransport.h` | `IMQTransport`, `FMQRequestSpec`, `FMQTransportResult`, `FMQFakeTransport`, `FMQHttpTransport` |
| `Auth/MQAuthProvider.h`, `Auth/MQSimpleAuthProvider.h` | `IMQAuthProvider`, `FMQSimpleAuthProvider` |
| `Blueprint/MQPinRouting.h` | `MQComputePinTransition` |
| `MQLog.h` | the `LogModularQuery` log category |

## Getting the client

There is one `UMQQueryClient` per game instance. It is a `UGameInstanceSubsystem`.

```cpp
static UMQQueryClient* Get(const UObject* WorldContextObject);
```

`Get` returns null outside of a running game instance. Always check it. `GameInstance->GetSubsystem<UMQQueryClient>()` is equivalent when you already hold the game instance. Do not keep a raw pointer to the client across game instances; keep a `TWeakObjectPtr<UMQQueryClient>`.

When the game instance shuts down, `Deinitialize` cancels every request in flight and clears every observer without calling any of them. It also lets go of the auth provider: the client object can outlive its game instance until the garbage collector reaches it, and the player's token must not stay in memory with it.

## The request and the state

A request is one value (declaration shown without its doc comments):

```cpp
struct MODULARQUERY_API FMQQueryRequest
{
	FMQKey Key;
	FMQRequestSpec Spec;
	FMQQueryOptions Options;
	TFunction<bool(const IMQAuthProvider* /*AuthProvider*/, FMQRequestSpec& /*OutSpec*/, FMQError& /*OutError*/)> RebuildSpec;
};
```

`Key` is the cache identity. `Spec` is what goes on the wire. `Options` is the cache, retry and timeout policy; a default-constructed one holds the built-in defaults, **not** the project's Default Options. `RebuildSpec` is optional; see [Building requests from a definition](#building-requests-from-a-definition). A request registered **without** one is sent exactly as it was given, every time (a refetch, a retry, a refetch after `RemoveQueries`): same URL, same headers, whatever has happened to the credentials since.

```cpp
struct MODULARQUERY_API FMQRequestSpec
{
	FString Verb = TEXT("GET");
	FString Url;
	TMap<FString, FString> Headers;
	TArray<uint8> Body;
	float TimeoutSeconds = 20.0f;

	/** Human-readable label for logs and debugging tools. */
	FString DebugName;
};
```

A hand-built `Spec.Url` is sent as given: it is not joined to the Base Url. Call `UMQSettings::ResolveUrl(const FString& UrlOrPath)` if you want that. An empty `Spec.Url` ends the fetch with `InvalidRequest` ("Request URL is empty; nothing was sent."). The timeout actually used is `Options.TimeoutSeconds`, not `Spec.TimeoutSeconds`. A body on a verb that is not POST, PUT, PATCH or DELETE is dropped, with its Content-Type, and a warning is logged. A body without a Content-Type, or with one that is only spaces, is sent as `application/json`.

The verb is put into its canonical form when a request is registered and again before it is sent. The canonical spelling is produced by

```cpp
MODULARQUERY_API bool Normalize(const FString& Verb, FString& OutVerb);
```

in the `MQHttpVerb` namespace: surrounding whitespace removed, upper case, an empty verb read as GET. It returns true for GET, HEAD, POST, PUT, PATCH, DELETE and OPTIONS, and false, leaving `OutVerb` untouched, for anything else. A verb that is not recognised is never sent: the fetch ends with `InvalidRequest` and the message "Unknown HTTP method '...'." (the verb as typed). `" get"` is the cached read it was meant to be.

What an observer receives is a copy of the query's state:

```cpp
DECLARE_DELEGATE_OneParam(FMQQueryStateDelegate, const FMQQueryState& /*State*/);
```

`FMQQueryState` has the fields `Key`, `Data` (`FMQJsonValue`), `Status`, `FetchStatus`, `Error` (`FMQError`), `bIsStale`, `bFromCache`, `UpdatedAt` and `FailedAttempts`, and the helpers `IsLoading()`, `IsFetching()` and `HasData()`. See [Blueprint Nodes](/docs/query/blueprint-nodes/#types-used-on-pins) for what each means.

## AddObserver and RemoveObserver

```cpp
FMQObserverId AddObserver(const FMQQueryRequest& Request, const UObject* Owner, FMQQueryStateDelegate OnUpdated, FSimpleDelegate OnOwnerLost = FSimpleDelegate());
void RemoveObserver(FMQObserverId ObserverId);
int32 NumObservers(const FMQKey& Key) const;
```

```cpp
using FMQObserverId = uint64;
static constexpr FMQObserverId MQ_InvalidObserverId = 0;
```

`AddObserver` subscribes to `Request.Key`, fetching if there is no fresh data. Several observers of one key share one request and one copy of the data.

### Example

A model object that shows one user's inventory for as long as a widget is alive:

```cpp
// MyInventoryModel.h
#pragma once

#include "CoreMinimal.h"
#include "Core/MQQueryClient.h"
#include "Core/MQQueryState.h"
#include "UObject/Object.h"
#include "MyInventoryModel.generated.h"

UCLASS()
class UMyInventoryModel : public UObject
{
	GENERATED_BODY()

public:
	/** Observes Inventory/<UserId> for as long as Owner, normally the widget that shows it, is alive. */
	void Observe(const UObject* Owner, const FString& UserId);

	/** Ends the observation early. Safe to call more than once. */
	void StopObserving();

private:
	void HandleState(const FMQQueryState& State);
	void HandleOwnerLost();

	TWeakObjectPtr<UMQQueryClient> ClientWeak;
	FMQObserverId ObserverId = MQ_InvalidObserverId;
};
```

```cpp
// MyInventoryModel.cpp
#include "MyInventoryModel.h"

#include "Json/MQJsonPath.h"

void UMyInventoryModel::Observe(const UObject* Owner, const FString& UserId)
{
	StopObserving();

	UMQQueryClient* Client = UMQQueryClient::Get(Owner);
	if (Client == nullptr)
	{
		return; // no running game instance
	}

	FMQQueryRequest Request;
	Request.Key.Append(TEXT("Inventory"));
	Request.Key.Append(UserId);
	Request.Spec.Verb = TEXT("GET");
	Request.Spec.Url = TEXT("https://api.example.com/inventory");
	Request.Spec.DebugName = TEXT("Inventory");
	Request.Options.StaleTimeSeconds = 30.0f;

	ClientWeak = Client;
	ObserverId = Client->AddObserver(
		Request,
		Owner,
		FMQQueryStateDelegate::CreateUObject(this, &UMyInventoryModel::HandleState),
		FSimpleDelegate::CreateUObject(this, &UMyInventoryModel::HandleOwnerLost));
}

void UMyInventoryModel::StopObserving()
{
	if (ObserverId != MQ_InvalidObserverId)
	{
		if (UMQQueryClient* Client = ClientWeak.Get())
		{
			Client->RemoveObserver(ObserverId);
		}
		ObserverId = MQ_InvalidObserverId;
	}
}

void UMyInventoryModel::HandleState(const FMQQueryState& State)
{
	if (State.IsLoading())
	{
		return; // nothing to show yet, and a fetch is under way
	}

	if (State.HasData())
	{
		FMQJsonValue Items;
		if (FMQJsonPath(TEXT("data.items")).Resolve(State.Data, Items))
		{
			UE_LOG(LogTemp, Log, TEXT("Inventory has %d items (stale: %d)"), Items.Num(), State.bIsStale ? 1 : 0);
		}
	}

	if (State.Error.IsError())
	{
		// The data, if any, is still on State: a failed refetch does not clear it.
		UE_LOG(LogTemp, Warning, TEXT("Inventory query failed: %s"), *State.Error.Message);
	}
}

void UMyInventoryModel::HandleOwnerLost()
{
	// The client has already dropped the registration; there is nothing to remove.
	ObserverId = MQ_InvalidObserverId;
}
```

### Guarantees

- **Synchronous first state.** `OnUpdated` fires once, synchronously, from inside `AddObserver`, with the current state, so a widget can paint at once from the cache. It then fires again on every later change.
- **Latest state, not every state.** An observer is guaranteed to end up with the latest state, not to be shown every state on the way. If an observer reacts to a state by changing the query again (refetching it, invalidating it, writing data to it), observers that had not yet been told about the first state are told about the newer one only. An observer can miss, for example, the failure of a fetch that another observer restarted on the spot.
- **Every state is delivered.** Unlike the Blueprint Observe nodes, which fire **On Loading**, **On Data** and **On Error** from the rule in [Blueprint Nodes](/docs/query/blueprint-nodes/#how-observe-nodes-decide-which-pin-fires), your delegate receives every state change. To apply the same rule yourself, call `MQComputePinTransition(Previous, Current, bHasBroadcastBefore)` from `Blueprint/MQPinRouting.h` with the last state you saw (a default-constructed `FMQQueryState` before the first) and read `bFireOnLoading`, `bFireOnData` and `bFireOnError`.
- **Owner.** `Owner` is held weakly and is required. When it dies the registration is dropped on the next broadcast or tick, whichever comes first. Nothing relies on `BeginDestroy`.
- **OnOwnerLost.** It fires exactly once if the client drops the registration **because the owner died**, after the registration is gone. It does not fire for `RemoveObserver`, and it does not fire when the client shuts down. It exists for callers that are kept alive by something other than the owner (a model, a manager, an object kept alive by the registration itself, as the async Blueprint nodes are), so that they can release themselves. A delegate bound with `CreateUObject` to the owner itself is never run after the owner has died.
- **When it fetches.** An entry with nothing to show (never loaded, or its last fetch failed or was cancelled) and nothing under way is always fetched, and so is an entry that was invalidated. `FMQQueryOptions::bRefetchOnObserve` only decides the remaining case: data that has merely aged past its stale time. An entry that is waiting out a retry delay is not restarted by a new observer; the observer is handed the current (Paused) state and hears about the retry when it happens.
- **Failure to register.** An empty key, a null `Owner`, or a client that is shutting down registers nothing and returns `MQ_InvalidObserverId`. The first two log a warning that says which it was.
- **One key, one request.** A cached entry remembers a single description of how to fetch it, and every registration replaces it. The `Spec`, `Options` and `RebuildSpec` of the most recently registered request become the entry's, even when that registration is answered from the cache and sends nothing, and they are what the next `Refetch`, `Invalidate` or retry uses. `FetchOnce` with a GET registers in the same way. Two call sites that share a key but disagree about the URL, the headers or the options will therefore overwrite each other, and which one a later refetch uses depends on which registered last. Always use one key with one request description.

### A pitfall: stopping from the first state

The first state arrives inside `AddObserver`, before it has returned the id. A delegate that wants to stop observing from that first call has no id to pass to `RemoveObserver` yet. Remember the wish in a flag, and call `RemoveObserver` once `AddObserver` has returned. The Observe nodes do this.

## FetchOnce

```cpp
void FetchOnce(const FMQQueryRequest& Request, const UObject* Owner, FMQQueryStateDelegate OnCompleted, FSimpleDelegate OnOwnerLost = FSimpleDelegate());
```

Fetches without subscribing. `OnCompleted` fires exactly once, always asynchronously, even on a cache hit and even when the request is turned down before anything is sent, so that exec order does not change with cache state.

What "fetch" means depends on the verb (`MQHttpVerb::IsSafeToRepeat`):

- **GET and HEAD** (and an empty verb) are a cached read. Fresh cache is served without touching the network, and a call that arrives while the same key is already being fetched shares that request. Data that is no longer fresh is fetched again **whatever `bRefetchOnObserve` says**: that option is about an observer arriving on aged data, and this is a request for current data. A failure is retried as the options say.
- **Any other verb** is an independent one-off call. It always sends its own request, even straight after an identical one; it is never retried automatically (the single 401, refresh, retry step still applies); and it neither reads nor writes the cache entry for `Request.Key`, which only labels the result. `Invalidate`, `Refetch`, `RemoveQueries` and `ClearAll` never touch a call in progress. To cache what such a call returns, pass it to `SetQueryData` from `OnCompleted`; to keep a non-GET request refreshed like any other query, observe it with `AddObserver`. Keys whose first segment is `$MQ.OneOff` are reserved for these calls.

### Example

A loader object that reads a profile once, on behalf of a widget. The loader outlives the widget, so the widget is the `Owner` and the loader is what the delegates are bound to.

```cpp
// MyProfileLoader.h
#pragma once

#include "CoreMinimal.h"
#include "Core/MQQueryState.h"
#include "UObject/Object.h"
#include "MyProfileLoader.generated.h"

UCLASS()
class UMyProfileLoader : public UObject
{
	GENERATED_BODY()

public:
	/** Reads the profile once. Owner, normally the widget that wants it, decides who is still listening. */
	void Load(const UObject* Owner);

private:
	void HandleProfile(const FMQQueryState& State);
	void HandleOwnerLost();
};
```

```cpp
// MyProfileLoader.cpp
#include "MyProfileLoader.h"

#include "Core/MQQueryClient.h"

void UMyProfileLoader::Load(const UObject* Owner)
{
	UMQQueryClient* Client = UMQQueryClient::Get(Owner);
	if (Client == nullptr)
	{
		return; // no running game instance
	}

	FMQQueryRequest Request;
	Request.Key.Append(TEXT("Profile"));
	Request.Spec.Url = TEXT("https://api.example.com/profile");

	Client->FetchOnce(
		Request,
		Owner,
		FMQQueryStateDelegate::CreateUObject(this, &UMyProfileLoader::HandleProfile),
		FSimpleDelegate::CreateUObject(this, &UMyProfileLoader::HandleOwnerLost));
}

void UMyProfileLoader::HandleProfile(const FMQQueryState& State)
{
	// The same test the Fetch Query node uses to choose Completed or Failed.
	if (State.Error.IsError())
	{
		UE_LOG(LogTemp, Warning, TEXT("Profile failed (kind %d): %s"),
			static_cast<int32>(State.Error.Kind), *State.Error.Message);
		return;
	}

	FMQJsonValue NameValue;
	FString Name;
	if (State.Data.TryGetField(TEXT("name"), NameValue) && NameValue.TryGetString(Name))
	{
		UE_LOG(LogTemp, Log, TEXT("Hello %s (from cache: %d)"), *Name, State.bFromCache ? 1 : 0);
	}
}

void UMyProfileLoader::HandleOwnerLost()
{
	// The owner died before the answer arrived; nobody is left to tell.
}
```

### How a FetchOnce can end

Every call that was accepted ends in exactly one of these.

| Outcome | What happens |
|---|---|
| Fresh cached data (GET or HEAD) | `OnCompleted` with the cached state, `bFromCache` true, and **no error** even if the entry still carries the error of an earlier refetch that failed: that failure was reported to whoever asked for that fetch. No request |
| Answer arrives | `OnCompleted` with the data (`bFromCache` false) |
| The request fails | `OnCompleted` with `Error` set after the retries are used up. If the query held data, the result carries the error **and** that data (`Status` stays Success) |
| Cancelled with no earlier result: `CancelFetch` on a query that had none, or `SetTransport` replacing the transport under it | `OnCompleted` with `Status = Error` and `Error.Kind = Cancelled` |
| Cancelled over data the query already had | `OnCompleted` with that data and no error |
| Empty `Request.Key` | `OnCompleted`, asynchronously, with `Status = Error` and `Error.Kind = InvalidRequest` |
| A verb that is not recognised | `OnCompleted` with `Status = Error` and `Error.Kind = InvalidRequest`. Nothing is sent and the cache is left alone |
| `Owner` dies before the result is handed over | `OnOwnerLost`, and `OnCompleted` is never called. The request is **not** cancelled: a POST that saves the game as its actor is destroyed still reaches the server |
| The client shuts down first | Neither delegate |
| `Owner` is null | Not accepted. A warning is logged, nothing is sent, and neither delegate is ever called |

Decide success with `State.Error.IsError()`, not with `Status`: a request that failed over earlier data has `Status = Success` and an `Error`. `Error` is set on the result only for a failure of the request **this** call was waiting on. If a query whose earlier fetch failed and left no data is cancelled while a call is waiting on it, the call completes with that earlier error rather than with `Cancelled` (this follows from reading the implementation; it is untested).

## Controlling the cache

```cpp
void Invalidate(const FMQKey& Key, EMQInvalidateMode Mode = EMQInvalidateMode::Prefix);
bool Refetch(const FMQKey& Key);
void CancelFetch(const FMQKey& Key);
bool TryGetState(const FMQKey& Key, FMQQueryState& OutState) const;
void SetQueryData(const FMQKey& Key, const FMQJsonValue& Data);
void RemoveQueries(const FMQKey& Key, EMQInvalidateMode Mode = EMQInvalidateMode::Prefix);
void ClearAll();
TArray<FMQKey> GetCachedKeys() const;
bool TryGetDebugInfo(const FMQKey& Key, FMQQueryDebugInfo& OutInfo) const;
```

```cpp
enum class EMQInvalidateMode : uint8
{
	/** The key and everything below it: Inventory also matches Inventory, 123 and Inventory, 123, Weapons. */
	Prefix,
	/** Only the query with exactly this key. */
	Exact
};
```

| Function | Behaviour |
|---|---|
| `Invalidate` | Marks matching entries stale. An observed entry refetches immediately; a fetch it already had under way is abandoned and a new one starts with a fresh retry budget, so the data comes from a request sent after the call. The one exception is a fetch whose request was itself sent earlier in the same frame: it is left running and its answer counts, so a burst of invalidations sends one request. An unobserved entry is only marked and refetches the next time something observes it, whatever `bRefetchOnObserve` says. Owners that have already died do not count as observers. One-off calls are never matched |
| `Refetch` | Forces a refetch of one exact key regardless of staleness. Returns whether the call **started a fetch cycle and announced it** to the entry's observers. True does not promise that a request went out: a cycle that cannot produce one (its request could not be rebuilt because there is no token, it has no URL, or its verb is not recognised) is announced as started and ends at once with an `InvalidRequest` error, which the observers are told as well. Read the entry's state for how the fetch is going. Returns false and does nothing when the key is not cached, when the entry already has a request in flight or a token refresh pending, or when there is no transport. An entry waiting out a retry delay restarts at once with a fresh retry budget |
| `CancelFetch` | Stops fetching a key without dropping cached data: cancels the request in flight, a retry that is waiting out its delay, and a pending token refresh. A response that has already arrived and is being parsed is discarded. Observers are told the fetch is over. A `FetchOnce` waiting on it completes (see above). Nothing happens, and nobody is told, if nothing was in progress |
| `TryGetState` | Copies the current state into `OutState`. Returns false if the key is not cached |
| `SetQueryData` | Writes data directly, for example an optimistic update. Creates the entry if needed, sets `Status` to Success, clears the error, marks the entry fresh and tells observers (`bFromCache` true). An empty key is ignored. It does not cancel a fetch in flight; that response replaces the data when it lands. A key nothing observes is kept for the entry's Cache Time (300 seconds, for a key that was never observed) and then dropped |
| `RemoveQueries` | Throws away what is cached for matching entries. An unobserved entry is removed outright, cancelling anything it had in flight. An observed entry is reset to Pending and fetched again at once, so its observers see Loading and then the new data. No live registration is dropped. What the fresh fetch sends depends on how the request was registered: a request with a `RebuildSpec` (every request made from a Query Definition) is built again with the credentials installed **now**, so clearing the cache at logout never re-sends the departing user's token, and with no token available the refetch fails with `InvalidRequest` and nothing goes out. A request registered **without** one (the plain Observe Query node, a spec put together by hand) is re-sent exactly as it was given, headers included; if one of its headers holds a token, that token goes out again. Stop observing such a request before clearing the cache at logout (an entry nothing observes is removed, and nothing is sent) |
| `ClearAll` | `RemoveQueries` for every entry. Observers stay registered. One-off calls in progress are left to finish. As with `RemoveQueries`, only a request that can be rebuilt is refetched with the credentials installed now; one registered without a `RebuildSpec` is re-sent as it was given |
| `GetCachedKeys` | A snapshot of every cached key. Leaves out one-off calls |
| `TryGetDebugInfo` | A snapshot of the entry's bookkeeping (observer count, retry and eviction times, last URL, size). Returns false if the key is not cached. It serialises the cached data to measure it, so do not call it every frame |

**Empty keys.** In C++, `Invalidate` and `RemoveQueries` with an empty key in `Prefix` mode match **every** entry. That is deliberate here. The Blueprint nodes refuse an empty key instead, because one is what an unconnected pin holds.

Unobserved data is dropped after its Cache Time, so data you write with `SetQueryData` for a key nobody observes is not permanent.

```cpp
// After a purchase, refresh every player's inventory:
Client->Invalidate(FMQKey({ TEXT("Inventory") }));

// or exactly one player's:
Client->Invalidate(FMQKey({ TEXT("Inventory"), TEXT("123") }), EMQInvalidateMode::Exact);

// Read without subscribing:
FMQQueryState State;
if (Client->TryGetState(FMQKey({ TEXT("Inventory"), TEXT("123") }), State) && State.HasData())
{
	// State.Data is the last data written
}
```

## Building requests from a definition

Members of `UMQQueryDefinition`:

```cpp
bool BuildRequest(
	const FMQQueryParams& Params,
	const IMQAuthProvider* AuthProvider,
	FMQQueryRequest& OutRequest,
	FMQError& OutError) const;
bool BuildKey(const FMQQueryParams& Params, FMQKey& OutKey, FMQError& OutError) const;
TArray<FName> GetRequiredParams() const;
```

`BuildRequest` turns a definition plus a set of parameters into a concrete request. It returns false, with `OutError.Kind = InvalidRequest` and a message that names the offending placeholder, when any template cannot be resolved. `AuthProvider` may be null (then `{AuthToken}` is a missing value). `OutRequest.Options` is the definition's own options when it overrides them, otherwise the project's Default Options.

The request it produces carries a `RebuildSpec` closure. `{AuthToken}` is substituted when a spec is built, so a spec is only as current as the moment it was made. The client therefore calls the closure before **every** request it sends for the query, and sends what it returns: when a fetch starts (first observe, refetch, invalidate, reset), when an automatic retry comes due (the wait can be long, and the token may have been replaced during it), and after a successful token refresh. The provider it is given is the one installed **at that moment**. If the closure fails (no token, say), the fetch ends with its error, as an `InvalidRequest` that is not retried, and nothing is sent. The closure holds the definition weakly and fails cleanly if it is gone. `AuthProvider` is used for the one synchronous build and is not kept, so a game may replace or destroy its provider at any time. For an authenticated endpoint, build the request this way rather than by hand.

A member for the `UMyInventoryModel` class above (declare `void ObserveDefinition(const UObject* Owner, UMQQueryDefinition* Definition, const FString& UserId);` and `class UMQQueryDefinition;` in its header):

```cpp
#include "Core/MQQueryDefinition.h"

void UMyInventoryModel::ObserveDefinition(const UObject* Owner, UMQQueryDefinition* Definition, const FString& UserId)
{
	UMQQueryClient* Client = UMQQueryClient::Get(Owner);
	if (Client == nullptr || Definition == nullptr)
	{
		return;
	}

	FMQQueryParams Params;
	Params.Set(TEXT("UserId"), UserId);

	FMQQueryRequest Request;
	FMQError Error;
	if (!Definition->BuildRequest(Params, Client->GetAuthProvider(), Request, Error))
	{
		UE_LOG(LogTemp, Warning, TEXT("Cannot build the request: %s"), *Error.Message);
		return;
	}

	ClientWeak = Client;
	ObserverId = Client->AddObserver(
		Request,
		Owner,
		FMQQueryStateDelegate::CreateUObject(this, &UMyInventoryModel::HandleState),
		FSimpleDelegate::CreateUObject(this, &UMyInventoryModel::HandleOwnerLost));
}
```

`FMQQueryParams` is the map of values:

```cpp
FMQQueryParams& Set(FName Name, const FString& Value);
FMQQueryParams& SetInt(FName Name, int64 Value);
bool Contains(FName Name) const { return Values.Contains(Name); }
const FString* Find(FName Name) const { return Values.Find(Name); }
```

Names ignore case. `Request.Key`, `Request.Spec` and `Request.Options` are filled in; the Base Url is already applied.

### The node classes

The Observe and Fetch nodes are `UBlueprintAsyncActionBase` classes whose static factory functions can also be called from C++ (they are marked internal to Blueprint, because the nodes are built from them). On the four Query Definition factories the endpoint comes **first** and `WorldContextObject` after it; a Blueprint author never sees the difference, because the world-context pin is hidden and found by name.

```cpp
static UMQObserveQueryDefinitionAction* ObserveQueryDefinition(
	UMQQueryDefinition* Definition,
	UObject* WorldContextObject,
	FMQQueryParams Params,
	FMQQueryOptions Options,
	bool bOverrideOptions = false);
static UMQObserveQueryDefinitionAction* ObserveQueryDefinitionRow(
	const UDataTable* DataTable,
	FName RowName,
	UObject* WorldContextObject,
	FMQQueryParams Params,
	FMQQueryOptions Options,
	bool bOverrideOptions = false);
static UMQFetchQueryDefinitionAction* FetchQueryDefinition(
	UMQQueryDefinition* Definition,
	UObject* WorldContextObject,
	FMQQueryParams Params,
	FMQQueryOptions Options,
	bool bOverrideOptions = false);
static UMQFetchQueryDefinitionAction* FetchQueryDefinitionRow(
	const UDataTable* DataTable,
	FName RowName,
	UObject* WorldContextObject,
	FMQQueryParams Params,
	FMQQueryOptions Options,
	bool bOverrideOptions = false);
```

A node created this way does nothing until `Activate()` is called. Prefer `AddObserver` and `FetchOnce` from C++: they give you the delegates and the guarantees described above without a UObject in between.

### FMQQueryDefinitionRef

`FMQQueryDefinitionRef` names one endpoint wherever it is stored (members shown): an asset or a row of a DataTable whose row struct is `FMQQueryDefinitionData` (or derived from it). It is the type the Query Definition nodes use internally, and it is not a Blueprint type.

```cpp
explicit FMQQueryDefinitionRef(UMQQueryDefinition* InAsset) : Asset(InAsset) {}
bool IsSet() const;
FString GetDisplayName() const;
bool Resolve(FMQQueryDefinitionData& OutData, FString& OutSourceName, FMQError& OutError) const;
bool BuildRequest(
	const FMQQueryParams& Params,
	const IMQAuthProvider* AuthProvider,
	FMQQueryRequest& OutRequest,
	FMQError& OutError) const;
bool BuildKey(const FMQQueryParams& Params, FMQKey& OutKey, FMQError& OutError) const;
TArray<FName> GetRequiredParams() const;
```

```cpp
#include "Core/MQQueryDefinitionRef.h"

FMQQueryDefinitionRef Ref;
Ref.Row.DataTable = MyTable;                      // a UDataTable whose row type is Query Definition Data
Ref.Row.RowName = FName(TEXT("GetInventory"));

FMQQueryRequest Request;
FMQError Error;
if (Ref.BuildRequest(Params, Client->GetAuthProvider(), Request, Error))
{
	// as above
}
```

`Resolve` fails with `InvalidRequest` and a message that says whether nothing is set, the table is not a table of Query Definitions, or the row is not in the table. If both the asset and the row are set, the asset wins. The closure installed by `BuildRequest` re-resolves through the reference at each rebuild, so it notices an asset that was deleted or a row that disappeared. `BuildKey` and `GetRequiredParams` read only the key templates and all templates respectively.

## Implementing IMQTransport

A transport is "something that can perform a request". The default is `FMQHttpTransport`, backed by the engine's HTTP module. Write your own to route requests through another stack, or to fake the network.

```cpp
using FMQTransportHandle = uint64;
static constexpr FMQTransportHandle MQ_InvalidTransportHandle = 0;

struct MODULARQUERY_API FMQTransportResult
{
	int32 StatusCode = 0;
	TMap<FString, FString> Headers;

	/** Response body decoded as UTF-8. Empty when the request never got a response. */
	FString Body;

	FMQError Error;
	double ElapsedSeconds = 0.0;

	bool IsSuccess() const { return !Error.IsError() && StatusCode >= 200 && StatusCode < 300; }
};

DECLARE_DELEGATE_OneParam(FMQTransportCallback, const FMQTransportResult& /*Result*/);

class MODULARQUERY_API IMQTransport
{
public:
	virtual ~IMQTransport() = default;

	virtual FMQTransportHandle Send(const FMQRequestSpec& Spec, FMQTransportCallback OnComplete) = 0;
	virtual void Cancel(FMQTransportHandle Handle) = 0;

	/** Cancels everything in flight. Called on GameInstance teardown and PIE stop. */
	virtual void CancelAll() = 0;

	/** Requests currently in flight. Used by tests and debugging tools. */
	virtual int32 NumInFlight() const = 0;
};
```

### The contract

- `OnComplete` is invoked on the **game thread**, exactly once per `Send` that was not cancelled.
- After `Cancel()` returns, `OnComplete` for that handle will never fire.
- `Send()` never invokes `OnComplete` re-entrantly, not even for an immediate failure. Defer it to a later tick.
- `CancelAll()` fires nothing.
- A result is a success when it has no error and a 2xx `StatusCode`. A response outside 200 to 299 must carry `Error.Kind = HttpStatus` with the code in `Error.HttpStatusCode`. Map failures to `Timeout`, `ConnectionFailed` and the other kinds; retry policy keys off the kind.
- Decode the body to UTF-8 text and parse a `Retry-After` header into `Error.RetryAfterSeconds` (negative when absent). **Do not parse JSON.** Parsing is the query core's job so that it can move off the game thread.
- The built-in transport reports an empty URL or verb in the spec as `InvalidRequest`, not as a connection failure, because retrying a request that has nowhere to go cannot help. Do the same.

### Skeleton

```cpp
#include "Transport/MQTransport.h"

class FMyTransport : public IMQTransport
{
public:
	virtual FMQTransportHandle Send(const FMQRequestSpec& Spec, FMQTransportCallback OnComplete) override
	{
		const FMQTransportHandle Handle = NextHandle++;
		Pending.Add(Handle, MoveTemp(OnComplete));

		// Start the real request here: Spec.Verb, Spec.Url, Spec.Headers, Spec.Body, Spec.TimeoutSeconds.
		// When it ends, call Finish(Handle, Result) on the game thread, and never from inside this function.
		return Handle;
	}

	virtual void Cancel(FMQTransportHandle Handle) override
	{
		Pending.Remove(Handle); // also stop the underlying work; its completion must not call Finish for this handle
	}

	virtual void CancelAll() override
	{
		Pending.Empty();
	}

	virtual int32 NumInFlight() const override
	{
		return Pending.Num();
	}

	/** Call on the game thread when the request for Handle has ended. */
	void Finish(FMQTransportHandle Handle, const FMQTransportResult& Result)
	{
		FMQTransportCallback Callback;
		if (Pending.RemoveAndCopyValue(Handle, Callback)) // not found: it was cancelled
		{
			Callback.ExecuteIfBound(Result);
		}
	}

private:
	TMap<FMQTransportHandle, FMQTransportCallback> Pending;
	FMQTransportHandle NextHandle = 1;
};
```

Install it with `Client->SetTransport(MakeShared<FMyTransport>());`. Hold your own transport by shared pointer if you need to call `Finish` later.

```cpp
void SetTransport(const TSharedRef<IMQTransport>& InTransport);
IMQTransport& GetTransport() const;
```

`SetTransport` abandons every fetch that was under way, through the old transport: requests in flight, retries waiting out a delay, waits for a token refresh. The observers of those entries are told, so nothing is left believing in a request the old transport will never answer. A `FetchOnce` that was waiting completes (see above). Nothing is refetched automatically.

## Testing game code with FMQFakeTransport

`FMQFakeTransport` is a scripted transport. It never touches the network or the clock. Requests do not complete on their own: they sit pending until the test flushes them, so a test can assert "two observers produced exactly one request" before deciding when, and in what order, requests resolve.

```cpp
virtual FMQTransportHandle Send(const FMQRequestSpec& Spec, FMQTransportCallback OnComplete) override;
void EnqueueResponse(const FString& UrlSubstring, const FMQTransportResult& Result);
void EnqueueJson(const FString& UrlSubstring, const FString& JsonBody, int32 StatusCode = 200);
void EnqueueError(const FString& UrlSubstring, EMQErrorKind Kind, int32 StatusCode = 0, const FString& Message = FString());
void SetDefaultResponse(const FMQTransportResult& Result);
int32 FlushAll();
bool FlushOne();
bool FlushHandle(FMQTransportHandle Handle);
const TArray<FMQRequestSpec>& GetSentRequests() const { return SentRequests; }
int32 NumSent() const { return SentRequests.Num(); }
int32 CountSentMatching(const FString& UrlSubstring) const;
int32 NumCancelled() const { return CancelledCount; }
void Reset();
```

- Scripted results match first-in, first-out among entries whose `UrlSubstring` is contained in the request URL. An empty substring matches any request. Each is consumed by one request.
- A request with no match gets the default response, which is a 404 (`HttpStatus`) unless you called `SetDefaultResponse`.
- Pump: `FlushAll()` completes every pending request, oldest first, and returns how many. `FlushOne()` completes the oldest. `FlushHandle()` completes one request out of order.
- Game thread only, like the rest of the stack.

Three more injection points make a test deterministic:

```cpp
void SetTimeProvider(TFunction<double()> InProvider);
double Now() const;
void SetFrameProvider(TFunction<uint64()> InProvider);
```

`SetTimeProvider` overrides the clock (default `FPlatformTime::Seconds()`), so staleness and retry backoff can be driven without sleeping: advance your clock and call `Client->Tick(0.1f)` to fire retries that have become due. `SetFrameProvider` overrides the frame counter (default `GFrameCounter`), whose only reader is the same-frame rule of `Invalidate`.

### A short example test

The state reaches your delegate after JSON parsing, which runs on a background task and is marshalled back to the game thread. After `FlushAll()` the test therefore has to let the game thread's task queue run. `Deinitialize()` in `AfterEach` cancels what is in flight and drops observers without calling them.

```cpp
#include "Misc/AutomationTest.h"

#if WITH_DEV_AUTOMATION_TESTS

#include "Async/TaskGraphInterfaces.h"
#include "Core/MQKey.h"
#include "Core/MQQueryClient.h"
#include "Core/MQQueryState.h"
#include "Engine/Engine.h"
#include "Engine/GameInstance.h"
#include "HAL/PlatformProcess.h"
#include "HAL/PlatformTime.h"
#include "Json/MQJsonPath.h"
#include "Transport/MQFakeTransport.h"
#include "UObject/StrongObjectPtr.h"

BEGIN_DEFINE_SPEC(FMyInventoryQuerySpec, "MyGame.Inventory.Query", EAutomationTestFlags::ProductFilter | EAutomationTestFlags_ApplicationContextMask)
	TStrongObjectPtr<UGameInstance> TestGameInstance;
	TStrongObjectPtr<UMQQueryClient> Client;
	TStrongObjectPtr<UGameInstance> Owner; // any live object works as an owner
	TSharedPtr<FMQFakeTransport> Fake;
END_DEFINE_SPEC(FMyInventoryQuerySpec)

void FMyInventoryQuerySpec::Define()
{
	BeforeEach([this]
	{
		TestGameInstance = TStrongObjectPtr<UGameInstance>(NewObject<UGameInstance>(GEngine));
		Client = TStrongObjectPtr<UMQQueryClient>(NewObject<UMQQueryClient>(TestGameInstance.Get()));
		Owner = TStrongObjectPtr<UGameInstance>(NewObject<UGameInstance>(GEngine));

		Fake = MakeShared<FMQFakeTransport>();
		Client->SetTransport(Fake.ToSharedRef());
	});

	AfterEach([this]
	{
		Client->Deinitialize();
		Client.Reset();
		Owner.Reset();
		TestGameInstance.Reset();
		Fake.Reset();
	});

	LatentIt(TEXT("delivers the parsed inventory, with one request"), [this](const FDoneDelegate& Done)
	{
		Fake->EnqueueJson(TEXT("/inventory"), TEXT(R"({"data":{"items":[{"id":1},{"id":2}]}})"));

		FMQQueryRequest Request;
		Request.Key = FMQKey({ TEXT("Inventory") });
		Request.Spec.Verb = TEXT("GET");
		Request.Spec.Url = TEXT("https://api.test/inventory");

		TArray<FMQQueryState> Seen;
		const FMQObserverId Id = Client->AddObserver(
			Request,
			Owner.Get(),
			FMQQueryStateDelegate::CreateLambda([&Seen](const FMQQueryState& State) { Seen.Add(State); }));

		TestEqual(TEXT("one request sent"), Fake->NumSent(), 1);
		Fake->FlushAll();

		const double Deadline = FPlatformTime::Seconds() + 5.0;
		while (!Seen.ContainsByPredicate([](const FMQQueryState& S) { return S.HasData(); })
			&& FPlatformTime::Seconds() < Deadline)
		{
			FTaskGraphInterface::Get().ProcessThreadUntilIdle(ENamedThreads::GameThread);
			FPlatformProcess::Sleep(0.001f);
		}

		const FMQQueryState* WithData = Seen.FindByPredicate([](const FMQQueryState& S) { return S.HasData(); });
		if (TestNotNull(TEXT("data arrived"), WithData))
		{
			FMQJsonValue Items;
			TestTrue(TEXT("the items resolve"), FMQJsonPath(TEXT("data.items")).Resolve(WithData->Data, Items));
			TestEqual(TEXT("two items"), Items.Num(), 2);
		}

		Client->RemoveObserver(Id);
		Done.Execute();
	});
}

#endif // WITH_DEV_AUTOMATION_TESTS
```

For failures, script `Fake->EnqueueError(TEXT("/inventory"), EMQErrorKind::HttpStatus, 500)`, flush, and advance your time provider past the retry delay before calling `Client->Tick(0.1f)` and flushing again.

## Authentication

`IMQAuthProvider` supplies the value of the reserved `{AuthToken}` placeholder through `GetAuthToken()`, optionally adds headers through `GetAuthHeaders()` (headers declared on the Query Definition win on a conflict), and can renew a token through `RefreshToken()` when a request is rejected with HTTP 401: the client rebuilds the request from its definition and retries once, at most once per fetch cycle, with at most one refresh outstanding at a time and a 30 second limit on an unanswered refresh. The provider is consulted before every send of a request built from a Query Definition (a retry included), and never for a request that has no `RebuildSpec`, which is sent exactly as given. Install a provider with `SetAuthProvider(const TSharedPtr<IMQAuthProvider>&)`; the built-in `FMQSimpleAuthProvider` holds one token and is what **Set Auth Token** installs. A provider that changes its own token should say so with `NotifyAuthCredentialsChanged()`; that does not cancel or restart anything, and a query that should be fetched again because the user changed is the caller's to invalidate or remove. `FMQSimpleAuthProvider::SetToken` trims the whitespace around a token and returns false, keeping the token it held, when a line break is left inside it; `TryNormalizeToken` applies the same rule without storing anything or logging. All provider methods are called on the game thread. The full contract, a worked provider and the login and logout sequences are on [Authentication](/docs/query/authentication/).

```cpp
virtual FString GetAuthToken() const = 0;
virtual void GetAuthHeaders(TMap<FString, FString>& OutHeaders) const {}
virtual void RefreshToken(TFunction<void(bool /*bSucceeded*/)> OnDone) = 0;
void SetAuthProvider(const TSharedPtr<IMQAuthProvider>& InProvider);
IMQAuthProvider* GetAuthProvider() const;
void NotifyAuthCredentialsChanged();
explicit FMQSimpleAuthProvider(FString InToken = FString());
bool SetToken(FString InToken);
void ClearToken();
static bool TryNormalizeToken(const FString& InToken, FString& OutToken);
bool HasToken() const { return !Token.IsEmpty(); }
static FMQSimpleAuthProvider* FromProvider(IMQAuthProvider* Provider);
```

The first three lines are on `IMQAuthProvider`, the next three on `UMQQueryClient`, the rest on `FMQSimpleAuthProvider`. `SetAuthProvider` with the provider that is already installed changes nothing; a different one counts as new credentials and abandons a refresh that was outstanding on the old one (the queries waiting on it surface their 401).

## Threading rules

| What | Rule |
|---|---|
| Every public method of `UMQQueryClient` | **Game thread only.** The cache is only ever mutated on the game thread and has no locks |
| `FMQQueryStateDelegate`, `OnOwnerLost` | Called on the game thread, never from another thread |
| `IMQTransport::Send`, `Cancel`, `CancelAll`, `NumInFlight`, and the completion callback | Game thread. The completion must not be invoked from inside `Send` |
| `IMQAuthProvider` methods and the `OnDone` passed to `RefreshToken` | Game thread. `OnDone` may be invoked synchronously from inside `RefreshToken` |
| `FMQSimpleAuthProvider` | Used on the game thread. An instance may be created and destroyed on any thread, and `FromProvider` is safe to call from any thread |
| JSON parsing of a response | Runs on a background task; the result is marshalled back to the game thread before it touches the cache |
| `FMQJsonValue::Parse` | Safe to call from any thread. Logs nothing |
| Reading an `FMQJsonValue` | Const and thread-safe once parsing has finished. Do not mutate a tree that is already in the cache; build a new one |
| `FMQFakeTransport` | Game thread only |

## FMQJsonValue basics

`FMQJsonValue` is a cheap-to-copy handle to one node of a parsed document; copies share the tree. It is a `USTRUCT`, not a `UObject`.

```cpp
static bool Parse(const FString& JsonText, FMQJsonValue& OutValue, FString& OutError);
bool IsValid() const { return Value.IsValid(); }
EMQJsonType GetType() const;
bool IsNull() const { return GetType() == EMQJsonType::Null; }
bool operator==(const FMQJsonValue& Other) const;
bool operator!=(const FMQJsonValue& Other) const { return !(*this == Other); }
bool TryGetString(FString& OutValue) const;
bool TryGetNumber(double& OutValue) const;
bool TryGetInt64(int64& OutValue) const;
bool TryGetInt32(int32& OutValue) const;
bool TryGetBool(bool& OutValue) const;
bool TryGetField(const FString& FieldName, FMQJsonValue& OutValue) const;
bool TryGetIndex(int32 Index, FMQJsonValue& OutValue) const;
int32 Num() const;
TArray<FString> GetFieldNames() const;
TArray<FMQJsonValue> GetArrayItems() const;
FString ToJsonString(bool bPrettyPrint = false) const;
FString ToDisplayString() const;
FString ToPlainString() const;
```

```cpp
FMQJsonValue Doc;
FString Error;
if (!FMQJsonValue::Parse(Text, Doc, Error))
{
	UE_LOG(LogTemp, Warning, TEXT("Not JSON: %s"), *Error);
	return;
}

FMQJsonValue Player;
FString Name;
int64 Id = 0;

// One step at a time ...
if (Doc.TryGetField(TEXT("data"), Player) && Player.TryGetField(TEXT("player"), Player))
{
	FMQJsonValue Field;
	if (Player.TryGetField(TEXT("name"), Field))
	{
		Field.TryGetString(Name);
	}
}

// ... or with a path
FMQJsonValue IdValue;
if (FMQJsonPath(TEXT("data.player.id")).Resolve(Doc, IdValue))
{
	IdValue.TryGetInt64(Id); // exact, even for a 64-bit id
}
```

`Parse` accepts any single JSON value as the root, skips one leading byte-order mark, and fails on empty text with "Cannot parse an empty JSON string.". The other failures say what is wrong and give the line and character. `Parse` follows RFC 8259 for a bare scalar root; inside an object or array the engine's reader is more lenient than the RFC (it accepts `True`, `NaN`, `inf`, `+1`, `01`, `1.` and `.5`, and a trailing comma in an array), and `Parse` does not tighten that.

`operator==` is content equality: two values are equal when they hold the same JSON, not only when they are the same node. Objects are compared field by field in any order with the field names compared exactly (letter case included), arrays in order, strings exactly, and numbers by value as written (`1`, `1.0` and `1e0` are equal; a parsed 64-bit id is compared by its digits, so `76561198000000001` equals only itself). A value that was never set equals only another one that was never set, not null. A number is never equal to a string, a boolean or null. The comparison is what Blueprint's **Contains**, **Find**, **Add Unique** and **Remove Item** use on an array of JSON Values; see [JSON Paths](/docs/query/json-paths/#comparing-json-values).

The accessors are strict: no type is converted into another. `ToPlainString` is for data (a string without quotes, a number without a fraction when it is whole, the digits of a large id) and `ToDisplayString` is a short label for debugging that must never be parsed or stored. `ToJsonString` writes JSON text back out. See [JSON Paths](/docs/query/json-paths/#as-string-get-json-preview-and-to-json-string).

`FMQJsonPath` resolves paths:

```cpp
explicit FMQJsonPath(const FString& InPath) : PathString(InPath) {}
bool IsValidPath() const;
const FString& GetParseError() const;
bool Resolve(const FMQJsonValue& Root, FMQJsonValue& OutValue) const;
FString ToCanonicalString() const;
```

### Numbers keep their source text

**A warning for code that reaches into the engine's JSON object.** A parsed document stores every number as the engine's `FJsonValueNumberString` rather than as a double, so that 64-bit ids survive; the double is worked out from the text when it is asked for. C++ code that reaches past `FMQJsonValue` into the engine's JSON object (`TryGetObject`, then `FJsonObject::TryGetNumberField`, or `FJsonValue::TryGetNumber` on a node taken from `Value`) therefore gets different answers than it would from a double. The integer overloads read the text with a plain atoi-style conversion, so they truncate instead of rounding (`1.9` gives 1, and `1e3` gives 1, not 1000) and they do not range-check. The double overloads still work.

Use `FMQJsonValue`'s own accessors instead: `TryGetNumber`, `TryGetInt64`, `TryGetInt32` and `ToPlainString` read the text exactly, refuse what does not fit, and report a number too large for a double as a failure rather than as infinity. `TryGetInt64` reads the digits themselves, so `76561198000000001` comes back digit for digit; whole numbers written as `42.0` or `1e3` are accepted and exact too. A number you build with `FMQJsonValue::MakeNumber` has no digits to go back to, so there only whole values below 2^53 are accepted.
