# OPC4 port switching from the Cisco touch panel

This guide covers the optional port-switch feature: buttons on the Cisco touch
panel that choose which OPC4 port is active.

**Contents**

1. [What it does](#1-what-it-does)
2. [How it works](#2-how-it-works)
3. [Files](#3-files)
4. [Requirements](#4-requirements)
5. [Setup, step by step](#5-setup-step-by-step)
6. [Configuration reference](#6-configuration-reference)
7. [Using the panel](#7-using-the-panel)
8. [Ochno Operated API reference](#8-ochno-operated-api-reference)
9. [Log messages and troubleshooting](#9-log-messages-and-troubleshooting)
10. [Security](#10-security)
11. [Limits and known behaviour](#11-limits-and-known-behaviour)
12. [Removing it](#12-removing-it)
13. [Test status](#13-test-status)
14. [Alternative without internet access](#14-alternative-without-internet-access-firmware-change)

---

## 1. What it does

The `opc4-port-switch` macro adds an **OPC4 Ports** panel to the **Control Panel**
of the Cisco touch controller or touch screen. The panel has:

```
┌──────────────────── OPC4 Ports ────────────────────┐
│ Active port  [ Port 1 ][ Port 2 ][ Port 3 ][ Port 4 ] │
│              [  None  ]                               │
│                  Switched to port 3                   │
└───────────────────────────────────────────────────────┘
```

- **Port 1–4**: tap one to make that port active on the OPC4.
- **None**: no port active (`activeport: 0`). Hide it with `showNoneButton: false`.
- **Status line**: shows `Switching to port N...`, then `Switched to port N`,
  or a plain-language failure message (see [Using the panel](#7-using-the-panel)).
- **Highlight**: the highlighted button is the port the OPC4 *reports* as active.
  It stays correct when someone switches on the OPC4 itself.

**UC / BYOD mode is not switchable from the panel.** Cisco rooms do not support
that switch, so it was removed. The heartbeat monitor still *shows* the mode.

---

## 2. How it works

```
 Touch panel button
        │  (UserInterface Extensions Widget Action event)
        ▼
 opc4-port-switch macro on the codec ──reads──► opc4-secrets macro (inactive)
        │  HTTPS (xapi HttpClient)
        ▼
 Ochno Operated API  https://operated.ochno.com
        │  1. POST /identity/oauth/v2/token        (login, client_credentials)
        │  2. PUT  /api/hubs/v1/{hubId}/state       { "activeport": N }
        ▼
 OPC4 (through the Ochno cloud connection)
        │  switches the port, then posts its status to the codec
        ▼
 opc_status widget ◄── opc4-heartbeat-monitor ──► button highlight follows it
```

**Why it goes through the cloud.** The OPC4 firmware has no local HTTP API. It
only *sends* status to the codec (`/putxml`), and the only service it listens on
is SSH, which macros cannot use. So the codec cannot command the OPC4 directly on
the LAN. The Ochno Operated API already offers port switching, and the cloud
forwards the command to the OPC4 and waits for it to confirm.

**Measured on a real OPC4 ("EDID Tester") on 2026-12-11:**
- the API call took 126–177 ms;
- the response already contained the new state reported by the device.

---

## 3. Files

| File | Where it goes | Purpose |
|---|---|---|
| `opc4-port-switch.js` | Codec macro **`opc4-port-switch`**, **active** | Creates the panel and handles button presses. The same code is used on every codec. |
| `opc4-secrets.js` | Codec macro **`opc4-secrets`**, **inactive** | Template that holds the API credentials and hub for this room. Fill in per codec. |
| `opc4-heartbeat-monitor.js` | Codec macro, active (recommended) | Supplies the live port status used for the highlight |
| `*.local.js` | Your PC only | Filled-in copies with real credentials. Git ignores them (`.gitignore`). |

---

## 4. Requirements

| Item | Requirement |
|---|---|
| Codec software | RoomOS **11.14.2.3 or later**, for Control Panel panels. The same requirement as the heartbeat monitor. |
| Codec access | **Admin** user to create and edit macros |
| Macros | `Macros Mode: On` (the Macro Editor offers to turn it on) |
| HTTP client | `HttpClient Mode: On`. The macro turns it on at start. |
| Network | **Outbound HTTPS (port 443) from the codec to `operated.ochno.com`.** Allow it through the firewall and proxy. |
| OPC4 | Registered in Ochno Operated and **online** (connected to the cloud) |
| Ochno API client | A server-to-server API client (`client_credentials`) with scope **`hubs:write`**. Add **`hubs:read`** if you want the macro to find the hub by serial number. The client must have access to the account that owns the hub. |
| Heartbeat monitor | Recommended, for the live highlight. Switching works without it. |

The codec uses its built-in certificate store for HTTPS. `operated.ochno.com`
has a public certificate, so `AllowInsecureHTTPS` is not needed.

---

## 5. Setup, step by step

### Step 1: Get an API client

In Ochno Operated, create a server-to-server API application for the customer's
account with the scopes `hubs:read hubs:write`. Note the **client ID** and
**client secret**.

> Use one API client per customer, limited to that customer's hubs. Do not
> reuse an Ochno-wide client. See [Security](#10-security).

### Step 2: Find the hub

You need the OPC4's **serial number** (on the label and in Ochno Operated, for
example `O44084323DD2EE`).

The **hub ID** is optional but recommended. If you only give the serial, the
macro looks the ID up on the first press and logs:
`Hub O44... has id 6938... - put this in opc4-secrets as hubId`.
Copy that ID into the secrets macro to skip the lookup from then on.

### Step 3: Create the `opc4-secrets` macro (leave it OFF)

1. Open the codec web interface, go to **Macro Editor**, and choose **Create new macro**.
2. Name it exactly **`opc4-secrets`**. The name must match, because the switch
   macro imports `./opc4-secrets`.
3. Paste the contents of `opc4-secrets.js` and fill in the values:
   ```js
   export const OPC4_API = {
     clientId: '<client id>',
     clientSecret: '<client secret>',
     hubId: '<hub id or empty>',
     hubSerial: 'O44084323DD2EE',
   };
   ```
4. **Save. Do not turn it on.** It only holds values; the switch macro reads them.

### Step 4: Create the `opc4-port-switch` macro (turn it ON)

1. In the Macro Editor, create a new macro named **`opc4-port-switch`**.
2. Paste the contents of `opc4-port-switch.js`. No edits are needed. Optionally
   set port names in `CONFIG`; see [Configuration reference](#6-configuration-reference).
3. Save it and **turn it on**.
4. The log should show:
   ```
   [OPC4 switch] Panel "OPC4 Ports" saved to the Control Panel
   ```
   and, if the heartbeat monitor is running:
   ```
   [OPC4 switch] OPC4 reports active port 1
   ```

### Step 5: Test

1. On the touch panel, open the **Control Panel**, then **OPC4 Ports**.
2. Tap a port. The status line shows `Switching to port N...`, then
   `Switched to port N`. Within a few seconds the highlight follows the OPC4's own
   report.
3. Tap your original port again to switch back.

### Updating later

- **New code:** replace the contents of `opc4-port-switch` and save. The secrets
  macro is untouched.
- **New credentials:** edit `opc4-secrets`, then restart `opc4-port-switch` (turn
  it off and on) so it reads the new values.

---

## 6. Configuration reference

### `opc4-secrets` (per codec)

| Key | Required | Description |
|---|---|---|
| `clientId` | yes | API client ID from Ochno Operated |
| `clientSecret` | yes | API client secret |
| `hubId` | one of the two | Hub ID in Ochno Operated. Fastest option, and needs only the `hubs:write` scope. |
| `hubSerial` | one of the two | OPC4 serial number. Used to look the hub ID up when `hubId` is empty. Needs `hubs:read`. |

### `CONFIG` in `opc4-port-switch` (same on every codec)

| Key | Default | Description |
|---|---|---|
| `apiBaseUrl` | `https://operated.ochno.com` | API address |
| `apiScope` | `hubs:read hubs:write` | Scopes requested at login. **Must be sent**: without it the API answers `Invalid scope`. Use `hubs:write` alone if `hubId` is set and the client only has that scope. |
| `panelName` | `OPC4 Ports` | Panel title on the Control Panel |
| `panelIcon` | `Input` | Panel icon. Any RoomOS panel icon name works. |
| `ports` | `[1, 2, 3, 4]` | Ports shown as buttons, e.g. `[1, 2]` for a room that uses only two |
| `portLabels` | `{}` | Button names, e.g. `{ 1: 'Laptop', 2: 'Table HDMI' }` |
| `showNoneButton` | `true` | Show the **None** button (no active port) |
| `statusWidgetId` | `opc_status` | Widget the heartbeat monitor fills; used for the highlight |
| `statusPollSeconds` | `2` | How often the highlight is refreshed from `opc_status` |
| `requestTimeoutSeconds` | `10` | Timeout for each API call |
| `debug` | `true` | Extra log lines |

### Widget IDs (do not rename)

| ID | What it is |
|---|---|
| `opc4_port_switch` | The panel |
| `opc_port_select` | The port buttons. Values `1`–`4`, `0` = None. |
| `opc_switch_msg` | The status line |

**Using your own widget.** The macro reacts to *any* widget with the ID
`opc_port_select`, including one you build yourself in the UI Extensions Editor.
A Group Button with values `1`–`4` (and `0` for None) works on the home screen or
in your own panel. Note that the macro still saves its own **OPC4 Ports** panel
at start.

---

## 7. Using the panel

| What you see | Meaning |
|---|---|
| A port is highlighted | The OPC4 reports that port as active |
| **None** is highlighted | The OPC4 reports no active port |
| Nothing highlighted | No report from the OPC4 yet. The heartbeat monitor is not running, or the OPC4 has not sent port information. |
| `Switching to port N...` | The request is on its way |
| `Switched to port N` | The OPC4 accepted the switch |

**Failure messages.** The panel shows a plain-language message. The highlight
returns to the real port. The technical detail goes only to the macro log, as
`Failed (<kind>): ...` (see [section 9](#9-log-messages-and-troubleshooting)).

| Panel message | Kind in log | Cause |
|---|---|---|
| *Could not reach the switching service. Please try again.* | `network` | The codec cannot reach `operated.ochno.com` (no internet, firewall, DNS, timeout), or the login service had a server error |
| *The OPC4 is not responding. Please try again shortly.* | `device` | The API answered 5xx to the switch: the OPC4 is offline or did not answer in time |
| *Port switching is not set up correctly. Please contact IT support.* | `setup` | Missing or wrong credentials, missing scope, hub not found, or no access to the hub (400 / 401 / 403 / 404) |
| *Could not switch the port. Please try again.* | `other` | Anything else |

**Fast taps.** One request is sent at a time. Taps made while a request is
running are not all sent: only the last one is, once the current request
finishes.

**Empty ports.** The OPC4 accepts switching to a port with nothing connected.
The screen then shows no picture. This was seen in testing.

---

## 8. Ochno Operated API reference

The full spec is `monorepo/doc/generated/openapi.json` ("Ochno Operated API").
The calls the macro uses are below. They are handy for testing with `curl` or
Postman.

### Log in (client credentials)

```
POST https://operated.ochno.com/identity/oauth/v2/token
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials&client_id=<id>&client_secret=<secret>&scope=hubs:read hubs:write
```

The response:

```json
{ "token_type": "Bearer", "access_token": "...", "access_expires_in": "2026-12-11T10:56:54.201Z", "scope": ["hubs:read","hubs:write"] }
```

- The token is valid for **1 hour**.
- The macro reuses it and logs in again 5 minutes before it expires, or
  immediately when the API answers `401`.
- Leaving out `scope` returns `400 Invalid scope`.

### List hubs (to find the hub ID)

```
GET https://operated.ochno.com/api/hubs/v1
Authorization: Bearer <token>             (scope hubs:read)
```

This returns an array of `{ id, name, serialNumber, accountId, spaceId }`.

### Read one hub

```
GET https://operated.ochno.com/api/hubs/v1/{hubId}
```

The current state is under `data.state`, e.g.
`{"connected":[1,0,0,0],"active":1,"mtrmode":false}`.

### Switch the port

```
PUT https://operated.ochno.com/api/hubs/v1/{hubId}/state
Authorization: Bearer <token>             (scope hubs:write)
Content-Type: application/json

{ "activeport": 2 }                        # 0 = none, 1-4 = port
```

The response is the new state reported by the OPC4:

```json
{ "connected":[1,0,0,0], "active":2, "mtrmode":false, "adminmode":true, "_meta":{"time":"..."} }
```

The endpoint also accepts `mtrmode`, but the macro does not use it (see
[section 1](#1-what-it-does)).

| Status | Meaning |
|---|---|
| 200 | Switched |
| 400 | Invalid body, e.g. a port outside 0–4 |
| 401 | Token missing or expired. The macro logs in again and retries once. |
| 403 | The API client lacks `hubs:write`, or has no access to this hub |
| 5xx | Server or hub problem. For example, the OPC4 is offline or did not answer in time. |

---

## 9. Log messages and troubleshooting

Open **Macro Editor**, then the **Log** pane. All lines start with `[OPC4 switch]`.

| Log line | Meaning, and what to do |
|---|---|
| `Panel "OPC4 Ports" saved to the Control Panel` | Started correctly |
| `OPC4 reports active port N` | The highlight is now following the OPC4 |
| `Request activeport=N` / `Done activeport=N` | A button press and its success |
| `Got API token, valid until ...` | Logged in to the API |
| `WARNING: clientId / clientSecret missing in the opc4-secrets macro` | Fill in `opc4-secrets`, then restart `opc4-port-switch` |
| `WARNING: set hubId or hubSerial in the opc4-secrets macro` | As above |
| `Failed (setup): clientId / clientSecret missing in the opc4-secrets macro` | A button was pressed while the secrets are empty. Fill in `opc4-secrets`. |
| Error about module `./opc4-secrets` not found when the macro starts | The secrets macro is missing or not named exactly `opc4-secrets` |
| `Failed (setup): Login failed: HTTP 400 ... Invalid scope` | The API client does not have the requested scopes. Change `apiScope`, or the client's scopes. |
| `Failed (setup): Login failed: HTTP 401` / `404 client not found` | Wrong client ID or secret |
| `Failed (setup): HTTP 403 ...` | The client lacks `hubs:write`, or has no access to this hub |
| `Failed (setup): Hub with serial ... not found for this API client` | Wrong serial, or the hub belongs to another account |
| `Failed (network): ...` (timeout or other network error) | The codec cannot reach `operated.ochno.com`. Check firewall, proxy and DNS. |
| `Failed (device): HTTP 5xx` | The OPC4 is probably offline in Ochno Operated. Check that it is online. |
| `Could not enable HttpClient` | Turn on `HttpClient Mode` manually: **Settings > Configuration > HttpClient > Mode = On** |
| No highlight at all | The heartbeat monitor is not running, or the OPC4 sends a plain heartbeat without `active=`. Switching still works. |

**Quick network check from a PC on the same network as the codec:**

```powershell
Test-NetConnection operated.ochno.com -Port 443
```

---

## 10. Security

- **Where the secret is.** The client secret sits in the `opc4-secrets` macro.
  **Anyone with admin access to the codec can read it.** RoomOS has no separate
  secret store for macros.
- **Limit what the client can reach.** Use one API client per customer, with
  only that customer's hubs and only the scopes it needs (`hubs:write`, plus
  `hubs:read` if the macro finds the hub by serial). Test clients that see many
  hubs must not be installed on customer codecs.
- **Rotate the secret** if it has been shared (by email, in chat, in a ticket)
  or when a codec leaves your control.
- **Never commit real credentials.** Keep filled-in copies as `*.local.js`; git
  ignores them.
- **Where data goes.** All traffic is HTTPS to `operated.ochno.com`. The macro
  sends no other data.

---

## 11. Limits and known behaviour

- **Needs the internet and the Ochno cloud.** If either is down, the buttons
  show a failure message. Heartbeat monitoring is unaffected, because it only uses
  the local network.
- **Highlight speed** depends on the OPC4 status report. The OPC4 reports on
  every change, so the highlight usually follows within a few seconds. The
  status line confirms the switch right away.
- **UC / BYOD cannot be switched from the panel** (not supported in Cisco rooms).
- **Personal mode / MTR mode codecs:** the same limits as the heartbeat monitor
  apply (see `README.md`, *Requirements and restrictions*).

---

## 12. Removing it

1. Turn off and delete the `opc4-port-switch` macro.
2. Delete the `opc4-secrets` macro.
3. In the UI Extensions Editor, delete the **OPC4 Ports** panel (`opc4_port_switch`).
4. Delete or disable the API client in Ochno Operated if it is no longer needed.

---

## 13. Test status

| Test | Result |
|---|---|
| Mock codec + mock API (panel, switching, None, fast taps, failure messages per kind, token reuse, 401 retry) | 14 of 14 passed |
| Real Ochno API: login, hub lookup, read state | Works |
| Real Ochno API: switch EDID Tester 1 → 2 → 1 | Works, 126–177 ms |
| Full macro on a real codec | **Not done yet** |

Points to confirm on the first real codec:
- the panel layout, including the None button on a second row;
- the longer failure messages fit in the status line;
- the codec can reach `operated.ochno.com`;
- the import from the inactive `opc4-secrets` macro works on that RoomOS version.

---

## 14. Alternative without internet access (firmware change)

For sites where the codec may not reach the internet, the OPC4 would have to
fetch the command itself. It already has the codec's address and login:

1. The macro writes the requested port to a hidden widget, e.g. `opc_request` =
   `active=2,id=17`.
2. New OPC4 firmware (`opc4_fw/.../network/cisco_service.c`) reads that widget
   every 1–2 s with `/getxml`. When `id` changes, it switches the port and
   reports its status as usual.

| | Cloud API (this feature) | LAN polling (firmware change) |
|---|---|---|
| Firmware change | none | yes, new release |
| Internet at site | needed | not needed |
| Delay | ~0.2 s API call | up to the poll interval |
| Credentials on codec | API client secret | nothing new |
| Available | now | after a firmware release |
