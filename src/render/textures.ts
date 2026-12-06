import { TILES } from "../tiles";

const TILE_IMAGE_SIZE = 16;

export async function createTileTextureAtlas(): Promise<ImageBitmap> {
  const size = Math.ceil(Math.sqrt(TILES.length));
  console.log(`creating tile texture atlas with size ${size}`);

  const canvas = new OffscreenCanvas(size * TILE_IMAGE_SIZE, size * TILE_IMAGE_SIZE);
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("could not get canvas context");

  await Promise.all(
    TILES.map((tile, i) => {
      const x = (i % size) * TILE_IMAGE_SIZE;
      const y = Math.floor(i / size) * TILE_IMAGE_SIZE;

      return new Promise<void>((resolve, reject) => {
        const image = new Image();
        image.addEventListener("load", () => {
          context.drawImage(image, x, y, TILE_IMAGE_SIZE, TILE_IMAGE_SIZE);
          resolve();
        });
        image.addEventListener("error", (event) => reject(event.error));
        image.src = tile.texture.href;
      });
    }),
  );

  return canvas.transferToImageBitmap();
}
