import shaders from "./shaders.wgsl?raw";

export async function run(gpuDevice: GPUDevice) {
  const canvas = document.createElement("canvas");
  document.body.appendChild(canvas);

  const canvasContext = canvas.getContext("webgpu");
  if (canvasContext === null) throw new Error("No canvas.");

  const shaderModule = gpuDevice.createShaderModule({
    code: shaders,
  });

  canvasContext.configure({
    device: gpuDevice,
    format: navigator.gpu.getPreferredCanvasFormat(),
    alphaMode: "premultiplied",
  });

  // prettier-ignore
  const vertices = new Float32Array([
     0.0,  0.6, 0, 1,   1, 0, 0, 1, 
    -0.5, -0.6, 0, 1,   0, 1, 0, 1,
     0.5, -0.6, 0, 1,   0, 0, 1, 1,
  ]);

  const vertexBuffer = gpuDevice.createBuffer({
    size: vertices.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });

  gpuDevice.queue.writeBuffer(vertexBuffer, 0, vertices);

  const vertexBuffers: GPUVertexBufferLayout[] = [
    {
      attributes: [
        {
          shaderLocation: 0,
          offset: 0,
          format: "float32x4",
        },
        {
          shaderLocation: 1,
          offset: 16,
          format: "float32x4",
        },
      ],
      arrayStride: 32,
      stepMode: "vertex",
    },
  ];

  const pipelineDescriptor: GPURenderPipelineDescriptor = {
    vertex: {
      module: shaderModule,
      entryPoint: "vertex_main",
      buffers: vertexBuffers,
    },
    fragment: {
      module: shaderModule,
      entryPoint: "fragment_main",
      targets: [
        {
          format: navigator.gpu.getPreferredCanvasFormat(),
        },
      ],
    },
    primitive: {
      topology: "triangle-list",
    },
    layout: "auto",
  };

  const renderPipeline = gpuDevice.createRenderPipeline(pipelineDescriptor);
  const commandEncoder = gpuDevice.createCommandEncoder();

  const clearColor = { r: 0.0, g: 0.5, b: 1.0, a: 1.0 };

  const renderPassDescriptor: GPURenderPassDescriptor = {
    colorAttachments: [
      {
        clearValue: clearColor,
        loadOp: "clear",
        storeOp: "store",
        view: canvasContext.getCurrentTexture().createView(),
      },
    ],
  };

  const passEncoder = commandEncoder.beginRenderPass(renderPassDescriptor);
  passEncoder.setPipeline(renderPipeline);
  passEncoder.setVertexBuffer(0, vertexBuffer);
  passEncoder.draw(3);
  passEncoder.end();

  gpuDevice.queue.submit([commandEncoder.finish()]);
}
