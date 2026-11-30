const supportedTypes = ["image/jpeg", "image/png", "image/webp"];

// Keep locally stored prototype photos small enough for browser storage.
export async function preparePostImage(file: File) {
  if (!supportedTypes.includes(file.type))
    throw new Error("JPG, PNG, WebP 사진을 선택해 주세요.");
  if (file.size > 10 * 1024 * 1024)
    throw new Error("사진은 한 장당 10MB 이하로 선택해 주세요.");
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode().catch(() => {
      throw new Error("사진을 읽지 못했어요. 다른 사진을 선택해 주세요.");
    });
    const ratio = Math.min(1, 1280 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("사진을 불러올 수 없어요.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (value) =>
          value
            ? resolve(value)
            : reject(new Error("사진을 준비하지 못했어요.")),
        "image/jpeg",
        0.78,
      );
    });
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("사진을 읽지 못했어요."));
      reader.readAsDataURL(blob);
    });
    return { file: new File([blob], "photo.jpg", { type: "image/jpeg" }), url };
  } finally {
    URL.revokeObjectURL(source);
  }
}
