/**
 * OPC4 secrets - Cisco RoomOS macro (keep this macro INACTIVE)
 *
 * Holds the Ochno Operated API details for opc4-port-switch.
 * Save it in the Macro Editor with the exact name: opc4-secrets
 * Do not turn it on. opc4-port-switch reads it with:
 *   import { OPC4_API } from './opc4-secrets';
 *
 * Anyone with admin access to this codec can read these values.
 */
export const OPC4_API = {
  clientId: '',        // API client id from Ochno Operated
  clientSecret: '',    // API client secret from Ochno Operated
  hubId: '',           // Hub id (fastest). Leave empty to look it up by serial
  hubSerial: '',       // OPC4 serial number, from the OPC4 label or Ochno Operated
};
