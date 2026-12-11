# OPC4 HTTP Reporter (status and heartbeat)

The OPC4 sends its status to another system over HTTP: on every change, and as a periodic heartbeat. The receiving system can then tell whether the OPC4 is alive and what it is doing.

## OPC4 side (any platform)

The OPC4 firmware has a general **HTTP reporter**, configured over MQTT on `hub/i/<hub-serial-number>/sys` (`config.httpreporter`). You set:

| Setting | Meaning |
| --- | --- |
| `url` | Where to POST (HTTP only, no HTTPS) |
| `headers` | Any headers the receiver needs, for example `Content-Type` and `Authorization` |
| `bodyTemplate` | The body to send, with placeholders |
| `heartbeatInterval` | Seconds between heartbeats (default 30) |

Placeholders filled in by the OPC4:

| Placeholder | Value |
| --- | --- |
| `{{sequence}}` | Counter 0-255, wraps to 0 |
| `{{connected}}` | Connected ports as a bitmap: port 1 = 1, port 2 = 2, port 3 = 4, port 4 = 8 |
| `{{active}}` | Active port, 0 = none |
| `{{mode}}` | `uc` or `byod` |

Because URL, headers and body are free, the same firmware works with any receiver. Each platform folder contains the payload for that platform.

## Platforms

| Platform | Folder | Receiver |
| --- | --- | --- |
| Cisco RoomOS | [cisco/README.md](cisco/README.md) | `opc4-heartbeat-monitor.js` macro |

Cisco documents:

| Document | For |
| --- | --- |
| [cisco/README.md](cisco/README.md) | Full guide: installation, configuration, panel, alerts, troubleshooting |
| [cisco/SETUP-GUIDE.md](cisco/SETUP-GUIDE.md) | Short step-by-step setup (support page) |
| [cisco/OPC4-FIRMWARE-CONFIG.md](cisco/OPC4-FIRMWARE-CONFIG.md) | OPC4 side: building the HTTP reporter payload for Cisco, old vs new settings |
| [cisco/INTEGRATION.md](cisco/INTEGRATION.md) | Integrators: using the OPC4 data |
| [cisco/opc4-config/](cisco/opc4-config/) | Ready-made OPC4 payloads (widget and message) |

[Back to all features](../README.md)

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

---

Ochno OPC4 Integrations | https://www.ochno.com | Support: https://www.ochno.com/support
