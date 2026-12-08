const CHUNK_SIZE: u32 = 16;
const TILES_PER_CHUNK = CHUNK_SIZE * CHUNK_SIZE;

struct Uniform {
  resolution: vec2f,
  chunkRenderedSize: f32,
  cameraPosition: vec2f,
}

struct Chunk {
  position: vec2i,
  tiles: array<u32, TILES_PER_CHUNK / 4>,
}

struct VertexOut {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) chunkIndex: u32, 
  @location(1) chunkUv: vec2f,
}

@group(0) @binding(0) var<uniform> uniformData: Uniform;
@group(0) @binding(1) var<storage, read> chunks: array<Chunk>;
@group(0) @binding(2) var textureSampler: sampler;
@group(0) @binding(3) var tileTextureAtlas: texture_2d<f32>;

@vertex
fn vertex_main(
  @builtin(instance_index) instanceIndex: u32,
  @builtin(vertex_index) vertexIndex: u32,
) -> VertexOut {
  let chunkUvs = array(
    vec2f(0.0, 1.0),
    vec2f(0.0, 0.0),
    vec2f(1.0, 0.0),
    vec2f(0.0, 1.0),
    vec2f(1.0, 1.0),
    vec2f(1.0, 0.0),
  );
  let chunkUv = chunkUvs[vertexIndex];

  let chunkPosition = chunks[instanceIndex].position;

  var output: VertexOut;
  output.position = vec4f(
    ((vec2f(chunkPosition) + chunkUv)
      * vec2f(1.0, -1.0)
      - uniformData.cameraPosition)
      / vec2f(uniformData.resolution)
      * uniformData.chunkRenderedSize,
    0.0, 1.0
  );
  output.chunkIndex = instanceIndex;
  output.chunkUv = chunkUv;

  return output;
}

@fragment
fn fragment_main(fragData: VertexOut) -> @location(0) vec4f {
  let tileX = min(u32(fragData.chunkUv.x * f32(CHUNK_SIZE)), CHUNK_SIZE - 1);
  let tileY = min(u32(fragData.chunkUv.y * f32(CHUNK_SIZE)), CHUNK_SIZE - 1);
  let tileIndex = tileY * CHUNK_SIZE + tileX;

  let tile = (chunks[fragData.chunkIndex].tiles[tileIndex / 4] >> (tileIndex % 4 * 8)) & 0xff;

  let tileTextureSize = 16.0;
  let tileAtlasDims = vec2f(textureDimensions(tileTextureAtlas));
  let tileAtlasCols = u32(tileAtlasDims.x / tileTextureSize);
  let tileTexturePosition = vec2f(f32(tile % tileAtlasCols), f32(tile / tileAtlasCols));

  let tileUv = (fract(fragData.chunkUv * f32(CHUNK_SIZE)) + tileTexturePosition)
    / tileAtlasDims
    * tileTextureSize;

  return textureSample(tileTextureAtlas, textureSampler, tileUv);
}
