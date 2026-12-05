import { shadersText } from "./shaders";

const UNIFORM_SIZE = 16;
const CHUNK_RENDERED_SIZE = 500;

export class Renderer {
  width = 0;
  height = 0;

  gpuDevice: GPUDevice;
  canvasContext: GPUCanvasContext;

  renderPassDescriptor: GPURenderPassDescriptor;
  renderPipeline: GPURenderPipeline;

  bindGroup: GPUBindGroup;
  uniformBuffer: GPUBuffer;

  constructor(gpuDevice: GPUDevice, canvas: HTMLCanvasElement) {
    const canvasContext = canvas.getContext("webgpu");
    if (canvasContext === null) throw new Error("Failed to get canvas context.");

    gpuDevice.addEventListener("uncapturederror", (event) => console.error(event.error));

    this.gpuDevice = gpuDevice;
    this.canvasContext = canvasContext;

    canvasContext.configure({
      device: gpuDevice,
      format: navigator.gpu.getPreferredCanvasFormat(),
      alphaMode: "premultiplied",
    });

    const shaderModule = gpuDevice.createShaderModule({
      code: shadersText,
    });

    this.renderPassDescriptor = {
      colorAttachments: [
        {
          clearValue: { r: 0, g: 0.5, b: 1, a: 1 },
          loadOp: "clear",
          storeOp: "store",
          view: canvasContext.getCurrentTexture().createView(),
        },
      ],
    };

    this.renderPipeline = gpuDevice.createRenderPipeline({
      vertex: {
        module: shaderModule,
        entryPoint: "vertex_main",
      },
      fragment: {
        module: shaderModule,
        entryPoint: "fragment_main",
        targets: [{ format: navigator.gpu.getPreferredCanvasFormat() }],
      },
      primitive: {
        topology: "triangle-list",
      },
      layout: "auto",
    });

    this.uniformBuffer = gpuDevice.createBuffer({
      size: UNIFORM_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    const nChunks = 4;
    const chunkDataSize = 2 + 16 * 16;

    const chunksData = new Int32Array(nChunks * chunkDataSize);
    let n = 0;
    for (let x = -1; x <= 0; x++) {
      for (let y = -1; y <= 0; y++) {
        const chunkData = chunksData.subarray(n++ * chunkDataSize);
        for (let i = 0; i < 16 * 16; i++) {
          chunkData[i + 2] = 50 + Math.random() * 50;
        }

        chunkData[0] = x;
        chunkData[1] = y;

        chunkData[2] = 0;
        chunkData[257] = 255;
      }
    }

    const chunkBuffer = gpuDevice.createBuffer({
      size: chunksData.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    gpuDevice.queue.writeBuffer(chunkBuffer, 0, chunksData);

    this.bindGroup = gpuDevice.createBindGroup({
      layout: this.renderPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: this.uniformBuffer },
        { binding: 1, resource: chunkBuffer },
      ],
    });

    this.resize(canvas.width, canvas.height);
  }

  resize(width: number, height: number) {
    const scale = 3;
    width /= scale;
    height /= scale;

    this.width = width;
    this.height = height;

    const uniformData = new ArrayBuffer(UNIFORM_SIZE);
    const uniformData_u32 = new Uint32Array(uniformData);
    const uniformData_f32 = new Float32Array(uniformData);
    uniformData_u32[0] = width;
    uniformData_u32[1] = height;
    uniformData_f32[2] = CHUNK_RENDERED_SIZE;

    this.gpuDevice.queue.writeBuffer(this.uniformBuffer, 0, uniformData);
  }

  render() {
    const commandEncoder = this.gpuDevice.createCommandEncoder();

    const colorAttachment = this.renderPassDescriptor.colorAttachments[0];
    if (colorAttachment) {
      colorAttachment.view = this.canvasContext.getCurrentTexture().createView();
    }

    const passEncoder = commandEncoder.beginRenderPass(this.renderPassDescriptor);
    passEncoder.setPipeline(this.renderPipeline);
    passEncoder.setBindGroup(0, this.bindGroup);
    passEncoder.draw(6, 4);
    passEncoder.end();

    this.gpuDevice.queue.submit([commandEncoder.finish()]);
  }
}
