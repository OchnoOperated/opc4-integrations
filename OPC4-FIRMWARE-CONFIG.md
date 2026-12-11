# OPC4 firmware: sending the heartbeat to a Cisco device with the HTTP reporter

This guide is for setting up the OPC4 side. It explains the move from the old Cisco-specific firmware settings to the general **HTTP reporter**, and how to build the configuration payload for a Cisco RoomOS device.

The Cisco side (the `opc4-heartbeat-monitor.js` macro) is described in `README.md` and `SETUP-GUIDE.md`.

## 1. What changed, and what did not

From the firmware with the HTTP reporter, the OPC4 no longer has Cisco-specific settings. It has one general reporter: it POSTs a body you define, to a URL you define, with headers you define. It sends on every status change and as a periodic heartbeat. This makes the heartbeat usable with any system that accepts HTTP, not only Cisco.

For Cisco, you point the reporter at the codec's `/putxml` and give it a RoomOS command as the body.

| | Old firmware (`cisco...` settings) | New firmware (`httpreporter`) |
| --- | --- | --- |
| What you configure | Codec address, username, password, interval | URL, headers, body template, interval |
| Who builds the RoomOS command | The firmware | You, as a template (ready-made files in `opc4-config/`) |
| Who encodes the login | The firmware (Base64 of `username:password`) | You, once, into the `Authorization` header |
| Connection to the codec | HTTP, port 80 | HTTP, port 80 (unchanged; HTTPS is not supported) |
| What the codec receives | `Basic` login header + widget `SetValue` command | The same request (with the widget body) |
| Heartbeat contents | Only `alive=N`; full status on changes | Your choice; we recommend the full status every time (section 6) |
| Other receivers | Cisco only | Any HTTP receiver (change URL, headers and body) |

**What does not change:**

- **The macro on the codec.** It reads the same `alive=...,connected=...,active=...,mode=...` text as before. A codec running the v2 macro (log line `Starting OPC4 heartbeat monitor v2`) needs no update.
- **The codec settings.** The old firmware also used plain HTTP on port 80, so `NetworkServices HTTP Mode` = `HTTP+HTTPS` was already required.
- **The codec user.** The same user and password keep working; only the way you enter them on the OPC4 changes.

**Verified:** the widget payload from section 3 was sent to a real OPC4 and the codec received the heartbeats through the v2 macro without any change on the codec.

## 2. Old vs new payload

Both are JSON messages published over MQTT to the hub's system topic:

```
hub/i/<hub-serial-number>/sys
```

**Old (Cisco-specific firmware)**

```json
{
  "config": {
    "ciscoenabled": true,
    "ciscohost": "192.168.6.1",
    "ciscousername": "opc4",
    "ciscopassword": "YourPassword",
    "ciscoheartbeatinterval": 30
  }
}
```

**New (HTTP reporter), same codec and login**

```json
{
  "config": {
    "httpreporterenabled": true,
    "httpreporterreset": true,
    "httpreporter": {
      "url": "http://192.168.6.1/putxml",
      "heartbeatInterval": 30,
      "headers": {
        "Content-Type": "text/xml",
        "Authorization": "Basic b3BjNDpZb3VyUGFzc3dvcmQ="
      },
      "bodyTemplate": "<Command><UserInterface><Extensions><Widget><SetValue><WidgetId>opc_status</WidgetId><Value>alive={{sequence}},connected={{connected}},active={{active}},mode={{mode}}</Value></SetValue></Widget></Extensions></UserInterface></Command>"
    }
  }
}
```

`b3BjNDpZb3VyUGFzc3dvcmQ=` is the Base64 of `opc4:YourPassword`. Use your own (section 4, step 3).

**Field by field**

| Old | New | Notes |
| --- | --- | --- |
| `ciscoenabled` | `httpreporterenabled` | Same meaning. `false` stops reporting but keeps the settings. |
| (none) | `httpreporterreset` | `true` deletes the saved reporter settings before applying the new ones. Use it for a first or clean setup; leave it out for small changes. |
| `ciscohost` | `httpreporter.url` | A full URL: `http://<codec-ip-or-name>/putxml`. HTTP only. Port 80 unless you add one (`http://host:8080/...`). |
| `ciscousername` + `ciscopassword` | `httpreporter.headers.Authorization` | `Basic ` followed by the Base64 of `username:password` (section 5). |
| `ciscoheartbeatinterval` | `httpreporter.heartbeatInterval` | Seconds, 0-4294. Must match `heartbeatIntervalSeconds` in the macro (default 30). |
| (built into firmware) | `httpreporter.headers.Content-Type` | `text/xml` for `/putxml`. Without it the OPC4 sends `application/json`, which is not what `/putxml` expects. |
| (built into firmware) | `httpreporter.bodyTemplate` | **Required.** The RoomOS command, with placeholders (section 3). |
| (built into firmware) | `httpreporter.heartbeatBodyTemplate` | Optional separate heartbeat body. Leave it out for Cisco (section 6). |

## 3. The body template

**Why it is required.** The old firmware knew it was talking to Cisco, so the Cisco command was built in. The reporter does not know what is on the other end; `bodyTemplate` is the text it sends. Without it there is nothing to send, so the firmware rejects a first setup without `bodyTemplate`. For another receiver you would write a different body (for example JSON); that is what makes the reporter general.

**Placeholders.** The OPC4 fills these in each time it sends:

| Placeholder | Becomes | Example |
| --- | --- | --- |
| `{{sequence}}` | Counter 0-255, then back to 0. Goes up on every send attempt, also failed ones. Starts at 0 after an OPC4 reboot. | `81` |
| `{{connected}}` | Connected ports as one number: port 1 = 1, port 2 = 2, port 3 = 4, port 4 = 8, added up | `9` = ports 1 and 4 |
| `{{active}}` | Active port, 0 = none | `1` |
| `{{mode}}` | `uc` or `byod` | `byod` |

`alive={{sequence}},connected={{connected}},active={{active}},mode={{mode}}` is sent as `alive=81,connected=9,active=1,mode=byod`, the payload the macro understands. Unknown placeholders are rejected by the firmware.

**Two bodies for Cisco.** Both are supported by the v2 macro; pick one.

| | Widget body | Message body |
| --- | --- | --- |
| File | `opc4-config/opc4-reporter-widget.json` | `opc4-config/opc4-reporter-message.json` |
| RoomOS command | `UserInterface Extensions Widget SetValue` on `opc_status` | `Message Send` with text `opc4:...` |
| Needs a widget on the codec | Yes, `opc_status`. The macro creates it in a hidden panel on start, so nothing to do. | No |
| Minimum codec user role | RoomControl | Integrator |
| Delivery | The macro reads the widget every second. Two updates within one second overwrite each other (harmless with full-status heartbeats). | Instant event, nothing lost |
| When | Default, same command as the old firmware | When the codec user can have the Integrator role |

Widget body:

```
<Command><UserInterface><Extensions><Widget><SetValue><WidgetId>opc_status</WidgetId><Value>alive={{sequence}},connected={{connected}},active={{active}},mode={{mode}}</Value></SetValue></Widget></Extensions></UserInterface></Command>
```

Message body:

```
<Command><Message><Send><Text>opc4:alive={{sequence}},connected={{connected}},active={{active}},mode={{mode}}</Text></Send></Message></Command>
```

Inside the JSON payload the body is one line in double quotes. It contains no double quotes itself, so it needs no escaping.

## 4. Building the payload step by step

**Step 1. Codec user.** Create a local user on the codec for the OPC4, for example `opc4`, with role **RoomControl** (widget body) or **Integrator** (message body). Do not use the admin account. See `SETUP-GUIDE.md` step 1. An existing user from the old firmware setup can be reused.

**Step 2. Codec HTTP.** Settings → `NetworkServices` → `HTTP Mode` = **HTTP+HTTPS**. Codecs that worked with the old firmware already have this.

**Step 3. Encode the login.** Base64 of `username:password`, with a colon in between. In PowerShell:

```powershell
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('opc4:YourPassword'))
```

On Linux or macOS: `printf '%s' 'opc4:YourPassword' | base64`

The header value is `Basic ` (with one space) followed by the result, for example `Basic b3BjNDpZb3VyUGFzc3dvcmQ=`.

**Step 4. Take a template.** Copy `opc4-config/opc4-reporter-widget.json` (or the message one).

**Step 5. Fill it in.**
- Replace `CODEC-IP` with the codec's IP address or DNS name.
- Replace `BASE64-OF-USERNAME:PASSWORD` with the result of step 3, keeping `Basic ` in front.
- Keep `heartbeatInterval` equal to the macro's `heartbeatIntervalSeconds` (both 30 by default).

**Step 6. Publish** the JSON to `hub/i/<hub-serial-number>/sys`. Do not publish it as a retained message: `httpreporterreset` would run again on every reconnect.

**Step 7. Check.**
- The reporter waits **60 seconds after the OPC4's network comes up** (once per boot) before it sends anything. A configuration change takes effect right away and sends the full status.
- The macro log then shows `Heartbeat received via widget: seq=... (ok)` (or `via message`), and the OPC4 Status panel shows `ONLINE`.
- On the OPC4 CLI, `debug net on` shows each send with the HTTP result; `debug net off` stops it.

## 5. Why the login has to be Base64

The codec checks the OPC4's login with HTTP **Basic authentication**. The standard requires the header in this exact form:

```
Authorization: Basic <Base64 of username:password>
```

The codec never accepted the plain password. The old firmware did the conversion itself: it joined `ciscousername` and `ciscopassword` with a colon, Base64-encoded the result and sent `Basic <result>` (`cisco_service.c`). The reporter sends every header exactly as configured, because other receivers may use other logins (API keys, tokens), so you do that conversion yourself. The codec receives exactly the same header as before.

If you put the plain `username:password` in the header, the codec answers **401** and the OPC4 keeps retrying.

Base64 is an encoding, not encryption: anyone can turn it back into the password. Treat the Base64 string like the password, and remember it is sent unencrypted over HTTP (as it was with the old firmware). Keep the OPC4 and codec on a trusted network or VLAN.

## 6. Full status in every heartbeat

The old firmware sent only `alive=N` as the heartbeat and the full status on changes. The ready-made templates leave `heartbeatBodyTemplate` out, so every heartbeat uses `bodyTemplate` and carries the full status:

- After a macro restart or codec reboot, the panel shows the right ports and mode within one heartbeat instead of `N/A` until the next change.
- If a widget update is lost, the next heartbeat corrects it.
- The macro only treats a payload as a status change when a value really changes, so alerts and logs are not affected.

To get the old behaviour (heartbeat with only `alive=N`), add to `httpreporter`:

```json
"heartbeatBodyTemplate": "<Command><UserInterface><Extensions><Widget><SetValue><WidgetId>opc_status</WidgetId><Value>alive={{sequence}}</Value></SetValue></Widget></Extensions></UserInterface></Command>"
```

To go back to full-status heartbeats, set `"heartbeatBodyTemplate": ""`.

## 7. Small changes later

Only send what changes; everything else is kept.

| Change | Message |
| --- | --- |
| New codec address | `{"config":{"httpreporter":{"url":"http://192.168.6.2/putxml"}}}` |
| New password or user | `{"config":{"httpreporter":{"headers":{"Content-Type":"text/xml","Authorization":"Basic <new Base64>"}}}}` (headers are replaced as a whole, so always include `Content-Type`) |
| Switch to the message body | `{"config":{"httpreporter":{"bodyTemplate":"<Command><Message><Send><Text>opc4:alive={{sequence}},connected={{connected}},active={{active}},mode={{mode}}</Text></Send></Message></Command>"}}}` (the codec user needs the Integrator role) |
| Different interval | `{"config":{"httpreporter":{"heartbeatInterval":60}}}` and set `heartbeatIntervalSeconds: 60` in the macro |
| Stop reporting | `{"config":{"httpreporterenabled":false}}` |
| Start again | `{"config":{"httpreporterenabled":true}}` |
| Start from scratch | Send the full payload again with `"httpreporterreset": true` |

Do not set `heartbeatInterval` to `0` (no heartbeats) with the heartbeat macro: the macro would report the OPC4 as offline.

## 8. Behaviour to know about

| Topic | Behaviour |
| --- | --- |
| Start-up | Nothing is sent for 60 s after the OPC4's network first comes up. After an OPC4 reboot the macro normally raises "heartbeat missing" and then "recovered"; that is correct. |
| Sequence | Goes up on failed sends too, and restarts at 0 after an OPC4 reboot. The macro logs missed updates or a jump; this is expected. |
| Failed sends | Retried after 1, 2, 4, 8, 16, 32, then every 60 s. Only the latest status is sent, not every change in between. |
| Response | Any HTTP 2xx counts as success. The response body is ignored. |
| Limits | URL 255 bytes, each template 1023 bytes, up to 8 headers (1024 bytes in total). The ready-made bodies are 143 and 233 bytes. |
| Storage | Settings, including the login header, are stored on the OPC4 and survive reboots and disabling. A full factory reset removes them. |
| Old settings | If a hub still has the old `cisco...` settings active, disable them so the codec does not receive two heartbeats with different counters. |

## 9. Troubleshooting

| Symptom | Check |
| --- | --- |
| Nothing in the macro log | Wait 60-90 s after the OPC4 starts. Run `debug net on` on the OPC4 to see whether it sends and what the codec answers. |
| OPC4 log shows HTTP 401 | The `Authorization` header is wrong: check `Basic ` + space, the Base64 of `username:password`, and that the user exists on the codec. |
| OPC4 log shows a connection failure or timeout | Codec IP in `url`, network path from the OPC4 to the codec on TCP 80, and `HTTP Mode` = `HTTP+HTTPS`. |
| OPC4 log shows HTTP 200 but the macro sees nothing | Widget body: the macro must be running (it creates `opc_status`). Message body: `transports.message` must be `true` in the macro, and the codec user needs the Integrator role. |
| Configuration rejected by the OPC4 | Missing `url` or `bodyTemplate` on first setup, a misspelt property, a placeholder that does not exist, or `https://` in the URL. |
| Macro shows OFFLINE between heartbeats | `heartbeatInterval` on the OPC4 is longer than `heartbeatIntervalSeconds` in the macro; make them equal. |
