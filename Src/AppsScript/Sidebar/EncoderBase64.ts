// Encodes binary data as base64 so it can pass through google.script.run, which only carries JSON-like values.

// keeps String.fromCharCode under the engine's argument count limit
const SIZE_CHUNK = 0x8000

/**
 * Encodes a blob as plain base64 without a data URL prefix.
 *
 * @param blob - Binary data such as a PNG.
 */
export async function encodeBlobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ""
  for (let offset = 0; offset < bytes.length; offset += SIZE_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + SIZE_CHUNK))
  }
  return btoa(binary)
}
