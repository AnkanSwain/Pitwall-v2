/**
 * Position.z / CarData.z arrive as base64-encoded deflate-compressed JSON.
 * DecompressionStream is natively supported in all modern browsers.
 */
export async function decompress(b64: string): Promise<unknown | null> {
  try {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const reader = ds.readable.getReader();
    writer.write(bytes);
    writer.close();

    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }

    const total = new Uint8Array(chunks.reduce((a, c) => a + c.length, 0));
    let off = 0;
    for (const c of chunks) {
      total.set(c, off);
      off += c.length;
    }
    return JSON.parse(new TextDecoder().decode(total));
  } catch (e) {
    console.warn('Decompress failed:', (e as Error).message);
    return null;
  }
}
