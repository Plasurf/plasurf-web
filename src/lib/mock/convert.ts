// The mock stands in for the server's conversion: in a browser it re-encodes
// the image (dropping metadata such as location) at a size browser storage
// can hold. Outside a browser (Node tests) it keeps the original bytes.

const DISPLAY_EDGE = 1280;

function dataUrl(bytes: Uint8Array, type: string) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `data:${type};base64,${btoa(binary)}`;
}

/**
 * A display data URL; null when this browser cannot decode the image,
 * "tooLarge" past `maxPixels` (width × height).
 */
export async function convertForDisplay(bytes: Uint8Array, type: string, maxPixels = Infinity): Promise<string | null | "tooLarge"> {
  if (typeof document === "undefined") return dataUrl(bytes, type);
  const source = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  try {
    const image = new Image();
    image.src = source;
    if (!(await image.decode().then(() => true, () => false))) return null;
    if (image.width * image.height > maxPixels) return "tooLarge";
    const ratio = Math.min(1, DISPLAY_EDGE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  } finally {
    URL.revokeObjectURL(source);
  }
}

const text = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));

/** The real still-image format from the file's bytes, or why it is refused. */
export function sniffImage(bytes: Uint8Array): { type: string } | { problem: "animated" | "heic" | "unsupported" } {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: "image/jpeg" };
  if (Array.from(bytes.subarray(0, 8)).join() === "137,80,78,71,13,10,26,10") {
    // APNG declares its animation (acTL) before the image data.
    const head = text(bytes, 0, Math.min(bytes.length, 4096));
    const idat = head.indexOf("IDAT");
    const actl = head.indexOf("acTL");
    return actl >= 0 && (idat < 0 || actl < idat) ? { problem: "animated" } : { type: "image/png" };
  }
  if (text(bytes, 0, 4) === "RIFF" && text(bytes, 8, 12) === "WEBP") {
    const animated = text(bytes, 12, 16) === "VP8X" && (bytes[20] & 0x02) !== 0;
    return animated ? { problem: "animated" } : { type: "image/webp" };
  }
  if (/^GIF8[79]a$/.test(text(bytes, 0, 6))) return { problem: "animated" };
  if (text(bytes, 4, 8) === "ftyp") {
    const brand = text(bytes, 8, 12);
    // HEIC/HEIF is not taken (policy: 이미지 업로드와 변환); its sequences are animations.
    if (["heic", "heix", "mif1"].includes(brand)) return { problem: "heic" };
    if (["hevc", "hevx", "msf1"].includes(brand)) return { problem: "animated" };
  }
  return { problem: "unsupported" };
}
