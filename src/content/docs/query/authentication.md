---
# Generated from Plugins/ModularQuery/Docs/Guide/Authentication.md by scripts/sync-content.mjs - edit the source, not this file.
title: "Authentication"
description: "After this page you can send a token with your queries from Blueprint or from C++, react to a rejected token, build login and logout, and explain why a Query Definition never contains a real..."
---

After this page you can send a token with your queries from Blueprint or from C++, react to a rejected token, build login and logout, and explain why a Query Definition never contains a real credential.

## How a token reaches a request

A Query Definition says *where* the token goes by writing the reserved placeholder `{AuthToken}`. The plugin fills it in when it sends the request. The usual place is a header:

| Header Templates | |
|---|---|
| Key | `Authorization` |
| Value | `Bearer {AuthToken}` |

Other schemes use the same placeholder:

| Scheme | Header value | What you pass as the token |
|---|---|---|
| Bearer | `Bearer {AuthToken}` | The token as the server issued it, without the word `Bearer`. |
| Basic | `Basic {AuthToken}` | The Base64 text of `user:password`, which you compute yourself. |
| API key | Header `X-API-Key` with value `{AuthToken}` | The key. |

How `{AuthToken}` behaves:

- It is **reserved**. Its value comes only from the auth provider, never from a Params entry, even if you add one called `AuthToken`. The name is not case-sensitive.
- It is read **before every send** of a request made from a Query Definition: the first request of a fetch, every refetch, invalidation or reset after it, and every automatic retry, including one that was waiting its turn while the token was replaced. A subscription that outlives a login picks up the new token without being recreated.
- With no token, the request is **not sent**. The query fails with an `Invalid Request` error. For a Query Definition node the message says that the definition uses `{AuthToken}` and no auth token is set. A request never goes out with an empty `Authorization` header.
- The plain **Observe Query** and **Fetch Query** nodes do not use the token and do not send any provider header. They send exactly what their pins say. Use a Query Definition node when a request needs authentication.
- `{AuthToken}` cannot be used in a **Query Key Template**. A token changes when it is refreshed, and the same query would become a new cache entry each time. Validation reports it as an error. Put something that identifies the user in the key instead, such as `{UserId}`.
- `{AuthToken}` in the **Url Template** works, but the token then ends up in server logs and in the engine's own HTTP log. Validation warns about it. Prefer a header.

## The Blueprint route

Three nodes manage the token:

| Node | What it does |
|---|---|
| **Set Auth Token** | Gives the Query Client the token to send. From then on every request made from a Query Definition sends it, including a retry that was waiting its turn. It does not fetch anything again by itself: follow it with **Invalidate All Queries**. An empty **Token** does the same as **Clear Auth Token**. |
| **Clear Auth Token** | Forgets the token. |
| **Has Auth Token** | True when a token is available for `{AuthToken}` right now. It says nothing about whether the server still accepts it. |

Pass the token itself, as the server issued it. Text that goes around it, such as the word `Bearer`, belongs in the definition's header. Spaces and line breaks around the token are dropped, so a token read from a file or pasted from a terminal works. A token that still has a line break inside it cannot go into a header; **Set Auth Token** refuses it with a warning and the token set before stays in use.

The token is kept in memory for the current game instance only, and is released when the game instance shuts down. It is never saved and never written to the log. If your game must keep a login across restarts, store the token yourself and call **Set Auth Token** at startup.

These nodes drive a built-in provider. If your project installs its own `IMQAuthProvider` from C++ (see below), **Set Auth Token** and **Clear Auth Token** log a warning and change nothing, so they cannot replace it behind your back. **Has Auth Token** works with any provider.

### Screens that open before the player has logged in

An **Observe Query (Definition)**, **Observe Query (Table Row)** or Named Pins node whose definition uses `{AuthToken}` can start before the player has logged in. With no token set, nothing is sent and **On Error** fires with an `Invalid Request` error that says the definition uses `{AuthToken}` and no auth token is set. **On Loading** fires immediately before it, because the node tried to fetch. The node stays subscribed.

Once the player has logged in, the next fetch of that query goes out with the token and **On Data** fires on the same node. **Set Auth Token** does not start that fetch itself. Follow it with **Invalidate All Queries**, or with **Invalidate Query** or **Refetch Query** for one query. A node that starts afterwards on the same key fetches too, because the query has no data.

This is the exception. Every other start-up problem still ends an Observe node after one **On Error**: a definition or table row that is not set, a missing parameter, an empty key. A **Fetch Query (Definition)** node has no later fetch to send the token with, so for it a missing token is a failure like any other: **Failed** fires, one step after the node's own output pin.

A subscription that is already running when the token is cleared stays subscribed. Its next fetch fails with `Invalid Request` until a token is set again.

### Recipe: log in

Create a definition for the login call, for example `MQ_Login`:

| Setting | Value |
|---|---|
| **Verb** | `POST` |
| **Url Template** | `/auth/login` (with **Base Url** set in Project Settings, or a full URL) |
| **Body Template** | `{"username": "{Username}", "password": "{Password}"}` |
| **Content Type** | `application/json` |
| **Query Key Template** | `Login` |

The password is a placeholder, so the asset contains no secret. The value is escaped for the inside of the JSON string when the request is sent, so a password with a quote in it still produces valid JSON.

In the graph, from the login button:

1. **Fetch Query (Definition, Named Pins)** with **Definition** `MQ_Login`. It gets pins **Username** and **Password**. Connect them to the text from your input fields, or to variables. Do not type a real password into a pin in the graph: a Blueprint is an asset too.
2. **Completed** > **Try Get String Path** with **Root** from **Get Query Data** on the **State** and **Path** `token` (use the field name your server returns) > **Set Auth Token** with that string as **Token**.
3. Connect **Set Auth Token** to **Invalidate All Queries**. Queries that are on screen are fetched again at once with the new token, and the rest are fetched again the next time something asks. This is also the step that makes a screen that was opened before the login fetch its data, as described above.
4. Open the logged-in screen.
5. **Failed** > show the error, using **Get Error Status Code** to tell a wrong password (typically `401`) from a network problem.

A POST made with **Fetch Query** is not cached and is never retried automatically, so a failed login is reported to you instead of being sent again behind your back.

### What happens on a 401

When the server answers `401`, the query fails with an `Http Status` error whose status code is `401`, and **On Error** (or **Failed**) fires. The plugin never retries a 401 on its own schedule.

The built-in provider has no way to obtain a new token, so it answers the plugin's refresh request with "no" immediately and the 401 reaches your pin unchanged. No extra network request is made. Log the player in again, call **Set Auth Token** with the new token, then **Invalidate All Queries**.

Two cases are handled for you. If you call **Set Auth Token** while a request is already on its way with the old token and that request comes back `401`, it is rebuilt with the new token and sent once more. And a retry that was waiting its turn when the token changed leaves with the new token, because a request is built again before every send.

To detect a rejected token in a graph, in **On Error** read **Get Query Error**, then check that **Get Error Kind** is `Http Status` and **Get Error Status Code** is `401`.

Do not connect **Invalidate All Queries** or **Invalidate Query** to the **On Error** pin of a query that is failing with 401. It would fetch, fail and invalidate again without end.

### Recipe: log out

In this order:

1. **Clear Auth Token**
2. **Clear Query Cache**
3. Close the screens that showed the player's data.

The order matters. **Clear Query Cache** resets every query that a node is still observing and fetches it again at once. A Query Definition node builds that request again with the token set at that moment. With the token already cleared, a query that needs one ends with an `Invalid Request` error and nothing is sent, so a screen that is still open shows an error instead of the previous player's data. If you cleared the cache first, those queries would fetch again with the old token.

Queries that need no token (public endpoints) are fetched again normally.

This guarantee belongs to Query Definition nodes. A **plain Observe Query** node never uses the auth token and has only the request it was given: if you typed an `Authorization` header into its **Headers** pin, **Clear Auth Token** does not touch it, and **Clear Query Cache** sends it again. Stop such nodes with **Stop Observing**, or destroy their widgets, before you log out. Better, replace them with a Query Definition node that uses `{AuthToken}`.

## The C++ route

Implement `IMQAuthProvider` when the token should renew itself without the game noticing: a 401 then turns into "get a new token, send the request once more". A Blueprint-only project does not need this. The interface is C++ only because refresh has retry and failure rules that belong in code your project owns.

```cpp
class IMQAuthProvider
{
public:
    virtual FString GetAuthToken() const = 0;
    virtual void GetAuthHeaders(TMap<FString, FString>& OutHeaders) const {}
    virtual void RefreshToken(TFunction<void(bool /*bSucceeded*/)> OnDone) = 0;
};
```

| Method | Contract |
|---|---|
| `GetAuthToken` | The value for `{AuthToken}`. Return an empty string for "no usable token right now"; requests that need it then fail with `Invalid Request` instead of going out unauthenticated. It is called before every send of a request built from a Query Definition (the first request of a fetch, every refetch, and every automatic retry), so return what you hold and do no work here. |
| `GetAuthHeaders` | Optional. Extra headers merged into every request built from a Query Definition, at the same moments. A header written on the definition wins when both set the same name (names are compared ignoring case). |
| `RefreshToken` | Obtain a new token, then call `OnDone(true)`, or `OnDone(false)` if you could not. Called only after a 401 for a request built from a Query Definition. |

The plain **Observe Query** and **Fetch Query** nodes never involve the provider. They are sent, and sent again, with exactly the headers they were given.

Every method runs on the game thread, and `OnDone` must be called on the game thread, exactly once. Call it last: it runs observers, and an observer may replace or destroy your provider.

### A complete minimal example

`MyAuthProvider.h`:

```cpp
#pragma once

#include "CoreMinimal.h"
#include "Auth/MQAuthProvider.h"

/** Holds an access token and a refresh token, and renews the access token on a 401. */
class FMyAuthProvider : public IMQAuthProvider, public TSharedFromThis<FMyAuthProvider>
{
public:
    /** Call after the player has logged in. */
    void SetTokens(const FString& InAccessToken, const FString& InRefreshToken);
    void ClearTokens();

    // IMQAuthProvider
    virtual FString GetAuthToken() const override;
    virtual void GetAuthHeaders(TMap<FString, FString>& OutHeaders) const override;
    virtual void RefreshToken(TFunction<void(bool)> OnDone) override;

private:
    FString AccessToken;
    FString RefreshTokenValue;
};
```

`MyAuthProvider.cpp`:

```cpp
#include "MyAuthProvider.h"

#include "GenericPlatform/GenericPlatformHttp.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"
#include "Json/MQJsonValue.h"

void FMyAuthProvider::SetTokens(const FString& InAccessToken, const FString& InRefreshToken)
{
    AccessToken = InAccessToken;
    RefreshTokenValue = InRefreshToken;
}

void FMyAuthProvider::ClearTokens()
{
    AccessToken.Reset();
    RefreshTokenValue.Reset();
}

FString FMyAuthProvider::GetAuthToken() const
{
    return AccessToken;
}

void FMyAuthProvider::GetAuthHeaders(TMap<FString, FString>& OutHeaders) const
{
    OutHeaders.Add(TEXT("X-Client-Version"), TEXT("1.4.2"));
}

void FMyAuthProvider::RefreshToken(TFunction<void(bool)> OnDone)
{
    if (RefreshTokenValue.IsEmpty())
    {
        OnDone(false); // Nothing to refresh with: let the 401 reach the game.
        return;
    }

    const FHttpRequestRef Request = FHttpModule::Get().CreateRequest();
    Request->SetURL(TEXT("https://auth.example.com/oauth/token"));
    Request->SetVerb(TEXT("POST"));
    Request->SetHeader(TEXT("Content-Type"), TEXT("application/x-www-form-urlencoded"));
    Request->SetContentAsString(FString::Printf(
        TEXT("grant_type=refresh_token&refresh_token=%s"),
        *FGenericPlatformHttp::UrlEncode(RefreshTokenValue)));

    // The engine completes HTTP requests on the game thread by default, which is what
    // IMQAuthProvider requires of OnDone. Hold the provider weakly: the answer can arrive
    // after the game instance, and the provider with it, has gone.
    const TWeakPtr<FMyAuthProvider> WeakSelf = AsWeak();
    Request->OnProcessRequestComplete().BindLambda(
        [WeakSelf, OnDone](FHttpRequestPtr, FHttpResponsePtr Response, bool bConnected)
        {
            bool bSucceeded = false;

            const TSharedPtr<FMyAuthProvider> Self = WeakSelf.Pin();
            if (Self.IsValid() && bConnected && Response.IsValid()
                && Response->GetResponseCode() >= 200 && Response->GetResponseCode() < 300)
            {
                FMQJsonValue Root;
                FMQJsonValue Field;
                FString Error;
                FString NewAccessToken;
                if (FMQJsonValue::Parse(Response->GetContentAsString(), Root, Error)
                    && Root.TryGetField(TEXT("access_token"), Field)
                    && Field.TryGetString(NewAccessToken))
                {
                    Self->AccessToken = NewAccessToken;

                    FString NewRefreshToken;
                    if (Root.TryGetField(TEXT("refresh_token"), Field) && Field.TryGetString(NewRefreshToken))
                    {
                        Self->RefreshTokenValue = NewRefreshToken;
                    }
                    bSucceeded = true;
                }
            }

            OnDone(bSucceeded); // Exactly once, and last.
        });
    Request->ProcessRequest();
}
```

Add `"ModularQuery"` and `"HTTP"` to your module's `PublicDependencyModuleNames`.

### Install it

Install the provider once per game instance. The Query Client is a Game Instance Subsystem, so a custom `UGameInstance` is a good place:

```cpp
#include "Core/MQQueryClient.h"
#include "MyAuthProvider.h"

void UMyGameInstance::Init()
{
    Super::Init();

    if (UMQQueryClient* Client = GetSubsystem<UMQQueryClient>())
    {
        AuthProvider = MakeShared<FMyAuthProvider>(); // member: TSharedPtr<FMyAuthProvider>
        Client->SetAuthProvider(AuthProvider);
    }
}
```

Then call `AuthProvider->SetTokens(...)` after login. When your provider changes its own token outside `RefreshToken`, tell the client with `Client->NotifyAuthCredentialsChanged()`, so a request that was already sent with the old token and comes back 401 is rebuilt with the new one instead of asking for a refresh. A retry that is waiting its turn needs nothing: it is built again when it is sent. `NotifyAuthCredentialsChanged` does not cancel or restart anything. After a login, invalidate what should be fetched again (in C++, `Client->Invalidate(FMQKey())` with an empty key matches every query; the Blueprint node **Invalidate All Queries** does the same). The rest of the client API is in [C++ API](/docs/query/cpp-api/).

If you only need a token holder, you do not have to write a class. `FMQSimpleAuthProvider` is the provider behind the Blueprint nodes:

```cpp
#include "Auth/MQSimpleAuthProvider.h"

Client->SetAuthProvider(MakeShared<FMQSimpleAuthProvider>(Token));
```

It drops whitespace around the token, as the Blueprint node does. `SetToken` returns false, logs a warning and keeps the token it held when the text has a line break inside it; a constructor given such text starts with no token.

### How a refresh works

A 401 triggers a refresh only when all of these hold: a provider is installed, the request was built from a Query Definition or a table row (so it can be rebuilt with a new token), and this fetch cycle has not refreshed yet. Then:

1. The plugin calls `RefreshToken`. The query stays in the `Fetching` state while it waits.
2. On `OnDone(true)`, the request is rebuilt from the definition, which substitutes `{AuthToken}` again, and sent **once more**. If that comes back 401 as well, it is an ordinary error.
3. On `OnDone(false)`, the original 401 reaches the query's error pin unchanged.

The rules around it:

- **One refresh attempt per fetch cycle.** A cycle is the first fetch of a query and each refetch, invalidation or reset after it. Retries inside one cycle do not count as new cycles. This bound stops expired credentials from becoming a request storm against an auth server that is already unhappy.
- **Single flight.** While one `RefreshToken` call is outstanding, every other query that receives a 401 waits for its answer instead of asking again. A 401 that answers a request sent before another query's refresh completed does not ask again either: that request went out with the old token, so it is rebuilt and sent once with the new credentials.
- **30-second limit.** If `RefreshToken` has not called `OnDone` within 30 seconds, the refresh is treated as failed, a warning is logged, and the queries that were waiting report their 401. An answer that arrives later is ignored.
- Replacing or clearing the provider while a refresh is outstanding abandons it the same way.
- Without a provider, a 401 is an ordinary `Http Status` error. The raw **Observe Query** and **Fetch Query** nodes never refresh.

## Why credentials never go into a definition

A Query Definition is a `.uasset`. A DataTable of definitions is a `.uasset` or a `.csv`. Both go into source control and into your cooked game. A real token typed into one is a credential leak that outlives the person who made it. So a definition contains only the placeholder `{AuthToken}`, and the real value comes from code you own at runtime. The same goes for graphs: a Blueprint is an asset, so do not type a password or key into a pin. Supply it from wherever your game keeps it.

Template error messages name the placeholder that failed, never its value.

### What validation checks

Data validation runs the same rules on a Query Definition asset and on every row of a DataTable of definitions. Right-click an asset and choose **Validate Assets**; the engine's Data Validation plugin also runs when you save, by default. Only values that are entirely literal are examined. A value with a placeholder in it, such as `Bearer {AuthToken}`, always passes, because the secret then arrives at runtime.

**Errors** (the asset should not be saved like this):

- A literal value in the headers `Authorization`, `Proxy-Authorization`, `X-Api-Key`, `Api-Key`, `ApiKey`, `X-Auth-Token`, `X-Access-Token` or `X-Amz-Security-Token`.
- Any header whose literal value starts with `Bearer ` or `Basic ` followed by something.
- A literal value for the URL query parameters `api_key`, `apikey`, `api-key`, `access_token`, `refresh_token`, `client_secret`, `password`, `pwd` or `secret`.
- A literal password before the host (`https://user:password@host`).
- An empty Url Template or Query Key Template, a Verb that is not an HTTP method the plugin sends, a placeholder with a reserved name, and `{AuthToken}` in a Query Key Template.

**Warnings** (legal, but worth a look because the name often carries a credential):

- A literal header value where the header name contains `token`, `secret`, `password`, `apikey`, `signature`, `session`, `credential` or `cookie`, or has `auth` or `key` as a word of its own (`X-Auth-Key`, `Ocp-Apim-Subscription-Key`).
- A literal query parameter named `key`, `token`, `auth`, `sig`, `signature`, `appid`, `access_key`, `subscription-key`, `api_token` or `auth_token`, or ending in `_key`, `_token` or `signature`. Underscores and hyphens are treated alike.
- A literal user name before the host with no password.
- A literal value for a body field named `password`, `pwd`, `secret`, `client_secret`, `token`, `access_token`, `refresh_token`, `api_key` or `apikey`, when the body reads as a JSON object or as form data.
- `{AuthToken}` in the Url Template.
- A Verb that works but is not written the way it is sent (` get`, or left empty).

Validation recognises credentials by name and by shape. It cannot know that a header called `X-Shop-Id` really holds a key. Treat it as a safety net, not a guarantee.

### What the Workbench does about it

The Query Workbench is where real tokens tend to get pasted. Its **Auth** tab keeps the credential for the editor session only and never saves it. When you generate a Query Definition from a request, the Auth tab becomes an `{AuthToken}` header, credential-shaped headers, query parameters, body fields and opaque path segments become placeholders, and every replacement is explained in the status line and the Output Log. The limits are the same as for validation: recognition is by name and shape. A short secret under an ordinary name, or a credential inside a body that is neither JSON nor form data, is copied as typed. Read the generated asset before you save it. See [Workbench](/docs/query/workbench/).
