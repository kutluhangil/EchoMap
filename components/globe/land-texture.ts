import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType } from 'three';

import { base64ToBytes } from '@/lib/utils/base64';
import { LAND_MASK_BASE64, LAND_MASK_HEIGHT, LAND_MASK_WIDTH } from './land-mask';

let texture: DataTexture | null = null;

/**
 * The continent mask as a GPU texture, built once from the bundled bitmap. A
 * DataTexture needs no image decoding or asset loading, so it behaves the same
 * under expo-gl on device and WebGL on the web. RGBA is used over a single
 * channel because it is the one format every GL backend accepts.
 */
export function getLandTexture(): DataTexture {
  if (texture) return texture;
  const bits = base64ToBytes(LAND_MASK_BASE64);
  const pixels = new Uint8Array(LAND_MASK_WIDTH * LAND_MASK_HEIGHT * 4);
  for (let i = 0; i < LAND_MASK_WIDTH * LAND_MASK_HEIGHT; i++) {
    const value = ((bits[i >> 3] ?? 0) >> (i & 7)) & 1 ? 255 : 0;
    pixels[i * 4] = value;
    pixels[i * 4 + 1] = value;
    pixels[i * 4 + 2] = value;
    pixels[i * 4 + 3] = 255;
  }
  texture = new DataTexture(
    pixels,
    LAND_MASK_WIDTH,
    LAND_MASK_HEIGHT,
    RGBAFormat,
    UnsignedByteType,
  );
  // Linear filtering turns the hard pixel edges into a ramp the shader can
  // smoothstep into a soft coastline.
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
