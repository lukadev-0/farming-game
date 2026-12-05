import { Renderer } from "./render";

export async function run(gpuDevice: GPUDevice) {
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

  const onAnimationFrame = () => {
    renderer.render();
    requestAnimationFrame(onAnimationFrame);
  };
  onAnimationFrame();
}
