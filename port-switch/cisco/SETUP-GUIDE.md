# OPC4 Port Switch: Setup Guide

This macro adds port buttons to the Cisco touch panel, so people in the room can choose which Ochno OPC4 port is active. The switch is sent through Ochno Operated.

## What you need

- A Cisco device on **RoomOS 11.14.2.3 or later**, in **shared mode** (not personal mode).
- **Admin** access to the Cisco device's web interface (only during setup).
- The OPC4 registered and **online in Ochno Operated**, and its serial number.
- An Ochno Operated **Client ID** and **Client Secret** (ask Ochno support).
- The files `opc4-port-switch.js` and `opc4-secrets.js` (provided by Ochno).
- Recommended: the OPC4 Heartbeat Monitor macro on the same device, so the panel also follows changes made on the OPC4 itself.

## Network

The Cisco device must be able to reach **`operated.ochno.com`** over **HTTPS (port 443)**.

**Note:** depending on the office network configuration, this may need a firewall rule, a proxy setting or a DNS change. Check with the customer's IT team.

## Steps

**Step 1. Open the Macro Editor.** Web interface → **Customization** → **Macro Editor**. If you are asked to enable macros, choose **Yes**.

**Step 2. Add the credentials.** **Create new macro** → name it exactly `opc4-secrets`. Paste the content of `opc4-secrets.js` and fill in `clientId`, `clientSecret` and `hubSerial`. **Save, and leave this macro switched off.**

**Step 3. Install the port switch.** **Create new macro** → name it `opc4-port-switch` → paste the full content of `opc4-port-switch.js`.

**[Screenshot 1: Macro Editor showing the opc4-secrets macro (off) and the opc4-port-switch macro with its code]**

**Step 4. Choose your options** (optional, at the top of the macro, in `CONFIG`):

- `portLabels: { 1: 'Laptop', 2: 'Table HDMI' }` names the buttons.
- `ports: [1, 2]` shows only the ports in use.
- `showNoneButton: false` hides the **None** button.

**Step 5. Save and enable.** Press **Save** and switch the `opc4-port-switch` toggle **on**.

**Step 6. Check it works.** On the touch panel, open the **Control Panel** → **OPC4 Ports** and tap a port. The text below the buttons shows **Switched to port N**.

**[Screenshot 2: OPC4 Ports panel on the touch panel, showing the port buttons and "Switched to port N"]**

## Good to know

- **None** turns all OPC4 ports off.
- The lit-up button is the port the OPC4 reports as active.
- UC / BYOD mode cannot be switched from the touch panel.
- If a switch fails, the panel shows a plain message. *Please try again* usually means a network or OPC4 problem. *Please contact IT support* means the setup needs fixing.
- Anyone with admin access to the Cisco device can read the credentials in `opc4-secrets`.
- To remove: delete both macros in the Macro Editor and the **OPC4 Ports** panel in the UI Extensions editor.

For details and troubleshooting, see the OPC4 Port Switch Installation and Reference Guide, or contact Ochno support.
