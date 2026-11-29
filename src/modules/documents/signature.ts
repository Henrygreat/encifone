export function matchesDocumentSignature(mime: string, bytes: Uint8Array) {
  const prefix = Buffer.from(bytes);
  const starts = (value: string, encoding: BufferEncoding = "ascii") => prefix.subarray(0, Buffer.byteLength(value, encoding)).equals(Buffer.from(value, encoding));
  switch (mime) {
    case "application/pdf": return starts("%PDF-");
    case "image/png": return starts("89504e470d0a1a0a", "hex");
    case "image/jpeg": return starts("ffd8ff", "hex");
    case "image/webp": return starts("RIFF") && prefix.toString("ascii", 8, 12) === "WEBP";
    case "application/msword":
    case "application/vnd.ms-excel": return starts("d0cf11e0a1b11ae1", "hex");
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": return starts("504b0304", "hex");
    case "text/csv":
    case "text/plain": {
      if (!prefix.length || prefix.some((byte) => byte < 32 && ![9, 10, 13].includes(byte))) return false;
      try {
        // The final multibyte sequence can straddle the range boundary.
        new TextDecoder("utf-8", { fatal: true }).decode(prefix, { stream: true });
        return true;
      } catch {
        return false;
      }
    }
    default: return false;
  }
}
