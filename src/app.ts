import { createNoise2D } from "simplex-noise";
import { Renderer } from "./render";
import { CHUNK_SIZE, TILES_PER_CHUNK, World, type ChunkData } from "./world";

const generateNoise = createNoise2D();

export async function run(gpuDevice: GPUDevice) {
  const world = new World();

  const canvas = document.createElement("canvas");
  document.body.appendChild(canvas);

  const renderer = new Renderer(gpuDevice, canvas);

  // https://webgpufundamentals.org/webgpu/lessons/webgpu-resizing-the-canvas.html
  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const width =
        entry.devicePixelContentBoxSize?.[0].inlineSize ||
        entry.contentBoxSize[0].inlineSize * devicePixelRatio;
      const height =
        entry.devicePixelContentBoxSize?.[0].blockSize ||
        entry.contentBoxSize[0].blockSize * devicePixelRatio;
      canvas.width = Math.max(1, Math.min(width, gpuDevice.limits.maxTextureDimension2D));
      canvas.height = Math.max(1, Math.min(height, gpuDevice.limits.maxTextureDimension2D));
      renderer.resize(canvas.width, canvas.height);
    }
  });
  resizeObserver.observe(canvas);

  for (let y = -2; y < 2; y++) {
    for (let x = -2; x < 2; x++) {
      const chunkData = generateChunk(x, y);
      world.setChunk(x, y, chunkData);
    }
  }

  const onAnimationFrame = () => {
    requestAnimationFrame(onAnimationFrame);
    renderer.render();

    for (const chunkIndex of world.dirtyChunks) {
      const chunk = world.getChunkByIndex(chunkIndex);
      if (chunk) {
        renderer.loadChunk(chunk);
      }
    }
    world.dirtyChunks.clear();
  };
  onAnimationFrame();
}

function generateChunk(chunkX: number, chunkY: number): ChunkData {
  const data = new Uint8Array(TILES_PER_CHUNK);

  let i = 0;
  for (let tileY = 0; tileY < CHUNK_SIZE; tileY++) {
    for (let tileX = 0; tileX < CHUNK_SIZE; tileX++) {
      const x = chunkX * CHUNK_SIZE + tileX;
      const y = chunkY * CHUNK_SIZE + tileY;

      const scale = 0.1;
      const noise = generateNoise(x * scale, y * scale);

      data[i++] = Math.floor(noise * 2 + 2);
    }
  }

  return data;
}
