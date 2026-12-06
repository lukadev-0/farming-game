import { shadersText } from "./shaders";
import { createTileTextureAtlas } from "./textures";
import { createNoise2D } from "simplex-noise";

const UNIFORM_SIZE = 16;
const CHUNK_RENDERED_SIZE = 500;

const TILE_TEXTURE_ATLAS = await createTileTextureAtlas();

export class Renderer {
  private width = 0;
  private height = 0;

  private gpuDevice: GPUDevice;
  private canvasContext: GPUCanvasContext;

  private renderPassDescriptor: GPURenderPassDescriptor;
  private renderPipeline: GPURenderPipeline;

  private bindGroup: GPUBindGroup;
  private uniformBuffer: GPUBuffer;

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
          clearValue: { r: 0.1, g: 0.1, b: 0.1, a: 1 },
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
    const generateNoise = createNoise2D();
    let n = 0;
    for (let chunkX = -1; chunkX <= 0; chunkX++) {
      for (let chunkY = -1; chunkY <= 0; chunkY++) {
        const chunkData = chunksData.subarray(n++ * chunkDataSize);
        chunkData[0] = chunkX;
        chunkData[1] = chunkY;

        let i = 0;
        for (let tileY = 0; tileY < 16; tileY++) {
          for (let tileX = 0; tileX < 16; tileX++) {
            const x = chunkX * 16 + tileX;
            const y = chunkY * 16 + tileY;

            const scale = 0.03;
            const noise = (generateNoise(x * scale, y * scale) + 1) / 2;

            let tile = 3;
            if (noise > 0.9) tile = 1;
            else if (noise > 0.3) tile = 0;
            else if (noise > 0.2) tile = 2;

            chunkData[2 + i++] = tile;
          }
        }
      }
    }

    const chunkBuffer = gpuDevice.createBuffer({
      size: chunksData.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    gpuDevice.queue.writeBuffer(chunkBuffer, 0, chunksData);

    const tileTextureAtlas = gpuDevice.createTexture({
      label: "tile atlas",
      format: "rgba8unorm",
      size: [TILE_TEXTURE_ATLAS.width, TILE_TEXTURE_ATLAS.height],
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST,
    });

    gpuDevice.queue.copyExternalImageToTexture(
      { source: TILE_TEXTURE_ATLAS },
      { texture: tileTextureAtlas },
      [TILE_TEXTURE_ATLAS.width, TILE_TEXTURE_ATLAS.height],
    );

    const sampler = gpuDevice.createSampler();

    this.bindGroup = gpuDevice.createBindGroup({
      layout: this.renderPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: this.uniformBuffer },
        { binding: 1, resource: chunkBuffer },
        { binding: 2, resource: sampler },
        { binding: 3, resource: tileTextureAtlas },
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
