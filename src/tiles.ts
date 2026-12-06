export type Tile = {
  name: string;
  texture: URL;
};

const textureUrl = (name: string) =>
  new URL(`./assets/textures/tiles/${name}.png`, import.meta.url);

export const TILES: Tile[] = [
  {
    name: "Grass",
    texture: textureUrl("grass"),
  },
  {
    name: "Farmland",
    texture: textureUrl("farmland"),
  },
  {
    name: "Sand",
    texture: textureUrl("sand"),
  },
  {
    name: "Water",
    texture: textureUrl("water"),
  },
];
