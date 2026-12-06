export const CHUNK_SIZE = 16;
export const TILES_PER_CHUNK = CHUNK_SIZE * CHUNK_SIZE;

export type ChunkData = Uint32Array;
export type Tile = number;

function chunkPositionToIndex(x: number, y: number): bigint {
  return (BigInt(y >>> 0) << 32n) | BigInt(x >>> 0);
}

function tilePositionToindex(x: number, y: number): number {
  return y * CHUNK_SIZE + x;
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
}
