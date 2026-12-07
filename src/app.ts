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

  const keysDown = new Set();
  window.addEventListener("keydown", (e) => {
    keysDown.add(e.code);
  });
  window.addEventListener("keyup", (e) => {
    keysDown.delete(e.code);
  });
  window.addEventListener("blur", () => {
    keysDown.clear();
  });

  for (let y = -4; y < 4; y++) {
    for (let x = -4; x < 4; x++) {
      const chunkData = generateChunk(x, y);
      world.setChunk(x, y, chunkData);
    }
  }

  const onAnimationFrame = () => {
    requestAnimationFrame(onAnimationFrame);

    for (const chunkIndex of world.dirtyChunks) {
      const chunk = world.getChunkByIndex(chunkIndex);
      if (chunk) {
        renderer.loadChunk(chunk);
      }
    }
    world.dirtyChunks.clear();

    let speedX = 0;
    let speedY = 0;
    if (keysDown.has("ArrowLeft") || keysDown.has("KeyA")) speedX -= 1;
    if (keysDown.has("ArrowRight") || keysDown.has("KeyD")) speedX += 1;
    if (keysDown.has("ArrowUp") || keysDown.has("KeyW")) speedY += 1;
    if (keysDown.has("ArrowDown") || keysDown.has("KeyS")) speedY -= 1;

    const speedLength = Math.hypot(speedX, speedY);
    if (speedLength !== 0) {
      speedX /= speedLength;
      speedY /= speedLength;
    }

    const movementSpeed = 0.01;
    renderer.cameraX += speedX * movementSpeed;
    renderer.cameraY += speedY * movementSpeed;

    renderer.render();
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

      const scale = 0.02;
      const noise = (generateNoise(x * scale, y * scale) + 1) / 2;

      let tile = 1;
      if (noise < 0.2) tile = 3;
      else if (noise < 0.3) tile = 2;
      else if (noise < 0.9) tile = 0;

      data[i++] = tile;
    }
  }

  return data;
}
