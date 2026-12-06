export const CHUNK_SIZE = 16;
export const TILES_PER_CHUNK = CHUNK_SIZE * CHUNK_SIZE;

export type ChunkData = Uint8Array;
export type Tile = number;

function chunkPositionToIndex(x: number, y: number): bigint {
  return (BigInt(y >>> 0) << 32n) | BigInt(x >>> 0);
}

function tilePositionToindex(x: number, y: number): number {
  return y * CHUNK_SIZE + x;
}

export class Chunk {
  index: bigint;
  data: ChunkData;
  constructor(index: bigint, data: ChunkData) {
    this.index = index;
    this.data = data;
  }
  get x(): number {
    return Number(BigInt.asIntN(32, this.index));
  }
  get y(): number {
    return Number(BigInt.asIntN(32, this.index >> 32n));
  }
}

export class World {
  chunks: Map<bigint, ChunkData> = new Map();
  dirtyChunks: Set<bigint> = new Set();

  getTile(x: number, y: number): Tile | undefined {
    const chunkX = Math.floor(x / CHUNK_SIZE);
    const chunkY = Math.floor(y / CHUNK_SIZE);
    const chunkIndex = chunkPositionToIndex(chunkX, chunkY);
    const tileX = x % CHUNK_SIZE;
    const tileY = y % CHUNK_SIZE;
    const tileIndex = tilePositionToindex(tileX, tileY);
    return this.chunks.get(chunkIndex)?.[tileIndex];
  }

  setTile(x: number, y: number, tile: Tile): boolean {
    const chunkX = Math.floor(x / CHUNK_SIZE);
    const chunkY = Math.floor(y / CHUNK_SIZE);
    const chunkIndex = chunkPositionToIndex(chunkX, chunkY);
    const tileX = x % CHUNK_SIZE;
    const tileY = y % CHUNK_SIZE;
    const tileIndex = tilePositionToindex(tileX, tileY);

    const chunkData = this.chunks.get(chunkIndex);
    if (chunkData === undefined) return false;
    if (chunkData[tileIndex] === tile) return false;

    chunkData[tileIndex] = tile;
    this.dirtyChunks.add(chunkIndex);

    return true;
  }

  setChunkByIndex(index: bigint, data: ChunkData) {
    this.chunks.set(index, data);
    this.dirtyChunks.add(index);
  }

  setChunk(x: number, y: number, data: ChunkData): bigint {
    const index = chunkPositionToIndex(x, y);
    this.setChunkByIndex(index, data);
    return index;
  }

  getChunkByIndex(index: bigint): Chunk | undefined {
    const data = this.chunks.get(index);
    if (data === undefined) return undefined;
    return new Chunk(index, data);
  }

  getChunk(x: number, y: number): Chunk | undefined {
    return this.getChunkByIndex(chunkPositionToIndex(x, y));
  }
}
