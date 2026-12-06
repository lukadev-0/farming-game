import { Chunk, TILES_PER_CHUNK, type ChunkData } from "../world";
import { shadersText } from "./shaders";
import { createTileTextureAtlas } from "./textures";

const UNIFORM_SIZE = 16;
const CHUNK_RENDERED_SIZE = 500;
const CHUNK_DATA_SIZE = 8 + TILES_PER_CHUNK;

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
  private chunksBuffer: GPUBuffer;
  private chunksLength: number = 16;
  private loadedChunks: Set<bigint> = new Set();
  private freeChunkSlots: number[] = Array.from({ length: this.chunksLength }, (_, i) => i);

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

    this.chunksBuffer = gpuDevice.createBuffer({
      size: this.chunksLength * CHUNK_DATA_SIZE,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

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
        { binding: 1, resource: this.chunksBuffer },
        { binding: 2, resource: sampler },
        { binding: 3, resource: tileTextureAtlas },
      ],
    });

    this.resize(canvas.width, canvas.height);
  }

  loadChunk(chunk: Chunk) {
    const freeSlot = this.freeChunkSlots.pop();
    if (freeSlot === undefined) return;

    const bufferData = new ArrayBuffer(CHUNK_DATA_SIZE);
    const bufferData_i32 = new Int32Array(bufferData);
    const bufferData_u8 = new Uint8Array(bufferData);

    bufferData_i32[0] = chunk.x;
    bufferData_i32[1] = chunk.y;
    bufferData_u8.set(chunk.data, 8);

    console.log(freeSlot);
    console.log(chunk.x, chunk.y);
    console.log(bufferData_u8);
    this.gpuDevice.queue.writeBuffer(this.chunksBuffer, freeSlot * CHUNK_DATA_SIZE, bufferData);
  }

  resize(width: number, height: number) {
    const scale = 2;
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
    passEncoder.draw(6, this.chunksLength);
    passEncoder.end();

    this.gpuDevice.queue.submit([commandEncoder.finish()]);
  }
}
