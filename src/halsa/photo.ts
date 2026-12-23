// Shrinks a photo on the phone: one copy for the AI to read, one stamp-sized for the day's list.
async function open(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close(): void }> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("Bilden gick inte att öppna. Prova en annan bild.");
  }
  return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url) };
}

function draw(source: CanvasImageSource, crop: [number, number, number, number], width: number, height: number, quality: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, ...crop, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

export interface Photo { image: string; thumb: string }
export async function preparePhoto(file: Blob): Promise<Photo> {
  const { source, width, height, close } = await open(file);
  try {
    const scale = Math.min(1, 1280 / Math.max(width, height));
    const side = Math.min(width, height);
    return {
      image: draw(source, [0, 0, width, height], Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), 0.82),
      thumb: draw(source, [(width - side) / 2, (height - side) / 2, side, side], 144, 144, 0.62),
    };
  } finally { close(); }
}
