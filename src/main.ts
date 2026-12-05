import "./main.css";

await main();

async function main() {
  const statusText = document.createElement("div");
  statusText.className = "status-text";
  statusText.textContent = "Initializing GPU...";
  document.body.appendChild(statusText);

  let gpuDevice: GPUDevice;
  try {
    gpuDevice = await initGpuDevice();
  } catch (error) {
    console.error(error);
    if (typeof error === "string") {
      statusText.textContent = error;
    } else {
      statusText.textContent = "Error when initializing GPU.";
    }
    return;
  }

  statusText.textContent = "Loading game...";

  let run: typeof import("./app").run;
  try {
    ({ run } = await import("./app"));
  } catch (error) {
    console.error(error);
    statusText.textContent = "Failed to load game.";
    return;
  }

  statusText.remove();
  await run(gpuDevice);
}

async function initGpuDevice(): Promise<GPUDevice> {
  if (navigator.gpu === undefined) {
    throw "WebGPU is required, which your browser does not support.";
  }

  const adapter = await navigator.gpu.requestAdapter();
  if (adapter === null) throw "Failed to get GPU adapter.";

  const device = await adapter?.requestDevice();
  return device;
}
