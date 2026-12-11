# OPC4 Port Switch for Cisco RoomOS: Installation and Reference Guide

This guide explains how to install, configure and support the OPC4 Port Switch integration. With it, the Ochno OPC4's active port can be chosen from the touch panel of a Cisco RoomOS device. It is written for installers, AV integrators and IT administrators.

For a short setup checklist, see the OPC4 Port Switch Setup Guide. For room users, see the user guide *Choosing the active input from the room's touch panel*.

## 1. Overview

The integration adds an **OPC4 Ports** panel to the **Control Panel** of the Cisco touch panel (Room Navigator or the device's own touch screen).

```
+---------------------------- OPC4 Ports ----------------------------+
| Active port   [ Port 1 ]  [ Port 2 ]  [ Port 3 ]  [ Port 4 ]         |
|               [  None  ]                                             |
|                         Switched to port 2                          |
+---------------------------------------------------------------------+
```

| Element | Function |
|---|---|
| **Port 1 – Port 4** | Makes that OPC4 port the active port |
| **None** | Turns all ports off (no active port). Can be hidden. |
| Lit-up button | The port the OPC4 reports as active |
| Status line | Confirms the switch, or shows a plain-language message if it fails |

The buttons can be renamed (for example **Laptop**, **Table HDMI**) and limited to the ports that are in use.

**Note:** UC / BYOD mode is not switched from the Cisco touch panel.

## 2. How it works

The integration uses two macros on the Cisco device.

| Macro | State | Purpose |
|---|---|---|
| `opc4-port-switch` | **On** | Creates the panel and handles button presses. The same code is used in every room. |
| `opc4-secrets` | **Off** | Holds the API credentials and the OPC4 identity for this room. It is read by `opc4-port-switch` and never runs itself. |

When a button is pressed:

| Step | What happens |
|---|---|
| 1 | `opc4-port-switch` receives the button press on the Cisco device. |
| 2 | It logs in to the Ochno Operated API at `https://operated.ochno.com` with the room's API credentials, over HTTPS. |
| 3 | It sends the switch command for this OPC4 to Ochno Operated. |
| 4 | Ochno Operated forwards the command to the OPC4, which switches and confirms. This normally takes well under a second. |
| 5 | The new state comes back in the reply, and the matching button lights up. |

```
Cisco touch panel
      |
      v
opc4-port-switch macro  --- reads --->  opc4-secrets macro (off)
      |
      |  HTTPS (TCP 443)
      v
Ochno Operated  (operated.ochno.com)
      |
      v
OPC4  --- switches port and confirms
```

**Why the cloud is used:** the OPC4 receives control commands through Ochno Operated. The Cisco device therefore needs internet access to `operated.ochno.com`. It does not need a direct network path to the OPC4.

**Working with the OPC4 Heartbeat Monitor:** if the OPC4 Heartbeat Monitor macro is installed on the same device, the lit-up button also follows changes made on the OPC4 itself (for example, a port switched with the button on the OPC4). Without it, the panel shows the correct port after each tap from the touch panel.

## 3. Requirements

| Item | Requirement |
|---|---|
| Cisco device | Cisco RoomOS device on **RoomOS 11.14.2.3 or later**, in **shared mode**. For example Room Bar, Room Bar Pro, Codec EQ, Codec Pro, Room Kit Pro, Board Pro, Desk Pro. |
| Device mode | Personal mode is not supported. Microsoft Teams Rooms mode: test first, as Cisco only partly supports macros in that mode. |
| Access | **Admin** user on the Cisco device's web interface (during installation only) |
| OPC4 | Registered in **Ochno Operated** and online |
| OPC4 identity | The OPC4 **serial number** (on the label and in Ochno Operated), or its **hub ID** in Ochno Operated |
| API credentials | An Ochno Operated **Client ID** and **Client Secret** with the permissions `hubs:write` and `hubs:read` |
| Network | Outbound HTTPS from the Cisco device to `operated.ochno.com`. See section 4. |
| Recommended | OPC4 Heartbeat Monitor macro on the same device |

## 4. Network requirements

| Item | Requirement |
|---|---|
| Destination | `operated.ochno.com` |
| Protocol / port | HTTPS, TCP 443, outbound from the Cisco device |
| Inbound | None |
| DNS | The Cisco device must resolve `operated.ochno.com` |

**Note:** depending on the office network configuration, this may need a firewall rule, a proxy setting or a DNS change. Agree the change with the customer's IT team before installation.

If the network forces all web traffic through a proxy, configure it on the Cisco device (**Settings → Configurations → NetworkServices → HTTP → Proxy**). Then confirm the device can reach `operated.ochno.com`.

## 5. Cisco device settings

Check these in the Cisco web interface under **Settings → Configurations**. For Webex cloud-registered devices, use **Control Hub → Devices → *device* → Configurations**.

| Setting | Value | Notes |
|---|---|---|
| Macros → Mode | **On** | The Macro Editor offers to turn this on |
| Macros → AutoStart | **On** (default) | Starts the macro again after a restart |
| HttpClient → Mode | **On** | The macro turns this on itself, unless the organisation locks the setting |
| HttpClient → AllowHTTP | No change | Not used; all traffic is HTTPS |
| HttpClient → AllowInsecureHTTPS | **Off** (default) | Not needed; `operated.ochno.com` uses a public certificate |
| Date and time | Correct, preferably from NTP | Secure connections fail if the clock is wrong |
| Certificate authorities | Keep the pre-installed list enabled (default) | Used to trust the `operated.ochno.com` certificate |

Nothing needs to be changed on the OPC4 itself.

## 6. API credentials

The integration needs an Ochno Operated API client of the **server-to-server** (client credentials) type.

| Item | Value |
|---|---|
| Client ID | Provided by Ochno or created in Ochno Operated |
| Client Secret | Provided with the Client ID. Treat it like a password. |
| Permissions | `hubs:write` (to switch ports) and `hubs:read` (to find the OPC4 by serial number) |
| Scope of access | Only the customer's own organisation and hubs |

**Note:** if you use the hub ID instead of the serial number, `hubs:write` alone is enough. In that case, set `apiScope: 'hubs:write'` in the macro's `CONFIG`.

Request credentials through the Ochno support portal, or create them in Ochno Operated if you have access.

## 7. Installation

### 7.1 Create the opc4-secrets macro

| Step | Action |
|---|---|
| 1 | Open the Cisco web interface and go to **Customization → Macro Editor**. If you are asked to enable macros, choose **Yes**. |
| 2 | Choose **Create new macro**. Name it exactly `opc4-secrets` (the name must match). |
| 3 | Paste the full content of `opc4-secrets.js`. |
| 4 | Fill in `clientId`, `clientSecret`, and either `hubId` or `hubSerial`. See the example below. |
| 5 | Press **Save**. **Leave the macro switched off.** |

```
export const OPC4_API = {
  clientId: '<Client ID>',
  clientSecret: '<Client Secret>',
  hubId: '',
  hubSerial: '<OPC4 serial number>',
};
```

### 7.2 Create the opc4-port-switch macro

| Step | Action |
|---|---|
| 1 | In the Macro Editor, choose **Create new macro**. Name it `opc4-port-switch`. |
| 2 | Paste the full content of `opc4-port-switch.js`. No changes are needed. |
| 3 | Optional: adjust `CONFIG` at the top of the macro. See section 8. |
| 4 | Press **Save** and switch the macro **on**. |
| 5 | Check the log at the bottom of the Macro Editor. It should show: `[OPC4 switch] Panel "OPC4 Ports" saved to the Control Panel` |

### 7.3 Test

| Step | Action |
|---|---|
| 1 | On the touch panel, open the **Control Panel** and tap **OPC4 Ports**. |
| 2 | Tap a port. The status line shows *Switching to port N...*, then *Switched to port N*. |
| 3 | Check that the OPC4 has switched, and that the tapped button is lit up. |
| 4 | Tap the original port to switch back. |
| 5 | If you entered only the serial number, the log shows `Hub <serial> has id <id> - put this in opc4-secrets as hubId`. Copy the ID into `opc4-secrets` as `hubId`, then switch `opc4-port-switch` off and on. |

## 8. Configuration reference

### 8.1 opc4-secrets (per room)

| Key | Required | Description |
|---|---|---|
| `clientId` | Yes | Ochno Operated API Client ID |
| `clientSecret` | Yes | Ochno Operated API Client Secret |
| `hubId` | One of `hubId` / `hubSerial` | Hub ID of the OPC4 in Ochno Operated. Recommended. |
| `hubSerial` | One of `hubId` / `hubSerial` | OPC4 serial number. Used to look up the hub ID when `hubId` is empty. |

### 8.2 CONFIG in opc4-port-switch (same for all rooms)

| Key | Default | Description |
|---|---|---|
| `apiBaseUrl` | `https://operated.ochno.com` | Ochno Operated API address |
| `apiScope` | `hubs:read hubs:write` | Permissions requested at login. Must match the API client's permissions. |
| `panelName` | `OPC4 Ports` | Panel name on the Control Panel |
| `panelIcon` | `Input` | Panel icon (any RoomOS panel icon name) |
| `ports` | `[1, 2, 3, 4]` | Ports shown as buttons, for example `[1, 2]` |
| `portLabels` | `{}` | Button names, for example `{ 1: 'Laptop', 2: 'Table HDMI' }` |
| `showNoneButton` | `true` | Show the **None** button |
| `statusWidgetId` | `opc_status` | Status widget filled by the OPC4 Heartbeat Monitor |
| `statusPollSeconds` | `2` | How often the lit-up button is refreshed from the Heartbeat Monitor |
| `requestTimeoutSeconds` | `10` | Timeout for each request to Ochno Operated |
| `debug` | `true` | Extra lines in the macro log |

### 8.3 Widget IDs

| ID | Description |
|---|---|
| `opc4_port_switch` | The OPC4 Ports panel |
| `opc_port_select` | The port buttons. Values `1`–`4`, and `0` for None. |
| `opc_switch_msg` | The status line |

Do not rename these IDs.

**Using your own button layout:** the macro responds to any widget with the ID `opc_port_select`. You can build your own Group Button with this ID in the UI Extensions Editor, for example on the home screen, using the values `1`–`4` (and `0` for None). The OPC4 Ports panel is still created when the macro starts.

## 9. Using the panel

| Panel shows | Meaning |
|---|---|
| A port is lit up | The OPC4 reports that port as active |
| **None** is lit up | No port is active |
| Nothing is lit up | No status yet: no tap since the macro started, and no status from the Heartbeat Monitor |
| *Switching to port N...* | The request is being sent |
| *Switched to port N* | The OPC4 has switched |
| *Could not reach the switching service. Please try again.* | The Cisco device cannot reach Ochno Operated |
| *The OPC4 is not responding. Please try again shortly.* | The OPC4 is offline or did not answer in time |
| *Port switching is not set up correctly. Please contact IT support.* | Credentials, permissions or OPC4 details are wrong |
| *Could not switch the port. Please try again.* | Unexpected error |

**Behaviour:**

- One request is sent at a time. If a user taps several buttons quickly, only the last choice is sent after the current request.
- If a switch fails, the lit-up button returns to the port that is really active.
- Switching to a port with nothing connected is allowed. The display then shows no picture.

## 10. Troubleshooting

Open **Customization → Macro Editor** and look at the log. All lines from this integration start with `[OPC4 switch]`. Failures are logged as `Failed (<type>): <detail>`, where the type is `network`, `device`, `setup` or `other`.

| Symptom or log line | Cause | Solution |
|---|---|---|
| OPC4 Ports is not on the Control Panel | Macro off, or RoomOS too old | Switch `opc4-port-switch` on. Check the RoomOS version (11.14.2.3 or later). |
| Error about `./opc4-secrets` when the macro starts | Secrets macro missing or wrongly named | Create `opc4-secrets` with exactly that name. If the error remains, switch `opc4-secrets` on as well; it only holds values. |
| `WARNING: clientId / clientSecret missing` | Secrets not filled in | Fill in `opc4-secrets`, then switch `opc4-port-switch` off and on. |
| `WARNING: set hubId or hubSerial` | OPC4 identity missing | Add `hubId` or `hubSerial` to `opc4-secrets`. |
| `Failed (network): ...` | No connection to `operated.ochno.com` | Check internet access, firewall (TCP 443), proxy, DNS and the device clock. |
| `Failed (setup): Login failed: HTTP 400 ... Invalid scope` | API client lacks a permission | Give the client `hubs:write` and `hubs:read`, or set `apiScope` to match the client. |
| `Failed (setup): Login failed: HTTP 401` or `client not found` | Wrong Client ID or Client Secret | Check the values in `opc4-secrets`. |
| `Failed (setup): HTTP 403` | API client has no access to this OPC4 | Check that the OPC4 belongs to the same organisation as the API client. |
| `Failed (setup): Hub with serial ... not found` | Wrong serial number, or OPC4 not visible to this client | Check the serial number, or use `hubId`. |
| `Failed (device): HTTP 408` or `HTTP 5xx` | OPC4 offline or not answering | Check that the OPC4 is powered, connected and online in Ochno Operated. |
| `Could not enable HttpClient` | Setting locked by the organisation | Set **HttpClient → Mode = On** manually. |
| Display is black after switching | Nothing connected to that port | Choose the port that is in use. |
| Lit-up button does not follow changes made on the OPC4 | Heartbeat Monitor not installed or not receiving data | Install and check the OPC4 Heartbeat Monitor. Switching still works. |

**Testing the connection from a computer on the same network:**

```
Test-NetConnection operated.ochno.com -Port 443
```

**When contacting Ochno support**, include:

- the Cisco device model and RoomOS version;
- the OPC4 serial number;
- the `[OPC4 switch]` lines from the macro log.

Do not send the Client Secret.

## 11. Security

- The Client Secret is stored in the `opc4-secrets` macro. **Anyone with admin access to the Cisco device can read it.** Limit admin access to the device.
- Use one API client per customer, limited to that customer's hubs and to the permissions in section 6.
- Rotate the Client Secret if it has been shared (for example by email or in a ticket), or when a device is decommissioned. Then update `opc4-secrets`.
- The macro never writes the Client Secret or login tokens to the log.
- The integration only sends switch requests to `operated.ochno.com` over HTTPS. No meeting or room content is sent.

## 12. Limitations

- **Internet access is required.** If the internet or Ochno Operated is unavailable, the buttons show a "try again" message. The OPC4 keeps working, and so does the Heartbeat Monitor.
- **UC / BYOD mode** cannot be switched from the touch panel.
- **Personal mode** is not supported. **Microsoft Teams Rooms mode**: test first.
- The OPC4 Ports panel is recreated each time the macro starts. Change the layout in `CONFIG`, not in the UI Extensions Editor.

## 13. Updating

| Change | Action |
|---|---|
| New macro version | Replace the content of `opc4-port-switch` and save. `opc4-secrets` is not affected. |
| New credentials | Edit `opc4-secrets`, then switch `opc4-port-switch` off and on. |
| Different OPC4 | Update `hubId` / `hubSerial` in `opc4-secrets`, then switch `opc4-port-switch` off and on. |

## 14. Removing the integration

| Step | Action |
|---|---|
| 1 | Switch off and delete the `opc4-port-switch` macro. |
| 2 | Delete the `opc4-secrets` macro. |
| 3 | In **Customization → UI Extensions Editor**, delete the **OPC4 Ports** panel. |
| 4 | Disable the API client in Ochno Operated if it is no longer used. |

## 15. Appendix: Ochno Operated API calls

For reference and testing (for example with Postman). The macro makes these calls automatically.

**Log in (client credentials)**

```
POST https://operated.ochno.com/identity/oauth/v2/token
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials&client_id=<Client ID>&client_secret=<Client Secret>&scope=hubs:read hubs:write
```

The reply contains `access_token`, valid for 1 hour. The `scope` parameter is required.

**Find the hub ID**

```
GET https://operated.ochno.com/api/hubs/v1
Authorization: Bearer <access_token>
```

This returns a list of hubs with `id`, `name` and `serialNumber`.

**Switch the port**

```
PUT https://operated.ochno.com/api/hubs/v1/<hub ID>/state
Authorization: Bearer <access_token>
Content-Type: application/json

{ "activeport": 2 }
```

`activeport` is `1`–`4` for a port, or `0` for none. The reply contains the new OPC4 state, for example `{"connected":[1,0,0,0],"active":2,...}`.

| Reply | Meaning |
|---|---|
| 200 | Switched |
| 400 | Invalid request, for example a port outside 0–4 |
| 401 | Not logged in, or the token has expired |
| 403 | Missing permission, or no access to this hub |
| 408 / 5xx | The OPC4 is offline or did not answer |

## Links

| Resource | Link |
| --- | --- |
| Ochno website | https://www.ochno.com |
| Ochno support | https://www.ochno.com/support |
| Knowledge base | https://www.ochno.com/knowledge_base |
| Contact Ochno | https://www.ochno.com/contact |
| Ochno Operated (cloud portal) | https://operated.ochno.com |
| Ochno Operated API documentation (OpenAPI / Swagger) | https://operated.ochno.com/doc/swagger/ |
| Ochno Operated API specification (OpenAPI JSON) | https://operated.ochno.com/doc/swagger.json |
| This repository | https://github.com/OchnoOperated/opc4-integrations |
| Cisco RoomOS xAPI reference | https://roomos.cisco.com/xapi |
| Cisco RoomOS macros (developer guide) | https://roomos.cisco.com/doc/TechDocs/MacroTutorial |

---

Ochno OPC4 Integrations | https://www.ochno.com | Support: https://www.ochno.com/support
