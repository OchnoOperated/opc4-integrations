# OPC4 Integrations

Integrations between the Ochno OPC4 and room and control systems. Each feature has its own folder; inside it, each receiving platform (Cisco RoomOS today) has its own subfolder.

## Features

| Feature | What it does | Platforms |
| --- | --- | --- |
| [HTTP Reporter](http-reporter/README.md) | The OPC4 reports its status over HTTP: a heartbeat to show it is alive, plus its connected ports, active port and UC/BYOD mode. The receiving system raises alerts when the OPC4 goes silent and can show the status. | [Cisco RoomOS](http-reporter/cisco/README.md) |
| [Port Switch](port-switch/README.md) | Choose the OPC4's active port from the room's control system, through the Ochno Operated API. | [Cisco RoomOS](port-switch/cisco/README.md) |

## Folder structure

```
README.md                      this overview
http-reporter/
  README.md                    how the OPC4 HTTP reporter works (platform independent)
  cisco/                       Cisco RoomOS: macro, OPC4 payloads, guides, tools
port-switch/
  README.md                    how port switching works (platform independent)
  cisco/                       Cisco RoomOS: macros and guides
```

## Adding a feature or platform

- New feature: create `<feature>/README.md` explaining what it does on the OPC4 side, and one subfolder per platform.
- New platform for an existing feature: create `<feature>/<platform>/` with its own `README.md`, and add it to the tables here and in the feature README.
- Each platform folder is self-contained: everything an installer needs for that feature on that platform is in it.

## Never commit

- Filled-in credential files: name them `*.local.js` (ignored by git).
- Distribution packages: `*.zip` (ignored by git).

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
