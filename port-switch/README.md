# OPC4 Port Switch

Lets a room's control system choose which OPC4 port is active (port 1-4, or none).

## How it works (any platform)

The OPC4 has no local control API, so switching goes through the cloud:

1. The control system logs in to the **Ochno Operated API** (`https://operated.ochno.com`) with an OAuth client ID and secret (`client_credentials`, scope `hubs:read hubs:write`).
2. It sends `PUT /api/hubs/v1/{hubId}/state` with `{"activeport": 0-4}` (0 = none).
3. The Ochno cloud passes the command to the OPC4, and the response contains the new state.

Any system that can make HTTPS requests can use this. Each platform folder contains the client for that platform.

## Platforms

| Platform | Folder | Client |
| --- | --- | --- |
| Cisco RoomOS | [cisco/README.md](cisco/README.md) | `opc4-port-switch.js` macro, credentials in `opc4-secrets.js` |

Cisco documents:

| Document | For |
| --- | --- |
| [cisco/README.md](cisco/README.md) | Full installation and reference guide |
| [cisco/SETUP-GUIDE.md](cisco/SETUP-GUIDE.md) | Short step-by-step setup (support page) |
| [cisco/USER-GUIDE.md](cisco/USER-GUIDE.md) | Room users: choosing the active input from the touch panel |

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
