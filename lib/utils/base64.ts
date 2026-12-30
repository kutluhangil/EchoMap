// React Native provides global `atob`/`btoa`; declare them so this stays typed
// regardless of the configured TS lib.
declare function atob(data: string): string;
declare function btoa(data: string): string;

/** Decode a base64 string to raw bytes (used for binary cloud uploads). */
export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Encode raw bytes to base64 (used for inline web audio and exports). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
