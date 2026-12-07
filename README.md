# Farming Game

![Screenshot](.github/screenshot.png)

Work in progress 2D tile based farming game.

It's written in TypeScript and runs in the browser! It uses a custom renderer
using WebGPU. I'm making this project to learn more about graphics programming!

**Try it out:** [farm.lukadev.me](https://farm.lukadev.me)

## Development Progress

Currently, only the basic renderer has been implemented. The world is split into
square chunks, each chunk contains an array of tiles. Each tile is a single byte
determining the kind of tile.

Each chunk is rendered as a quad. The fragment shader looks up the tile in the
chunk and renders the correct texture.

None of the actual gameplay functionality has been implemented yet.

The world is procedurally generated using simplex noise. Right now, it just
generates a fixed area at startup. The plan is to have an infinitely generating
world.

## Build from source

You'll need [Node.js][nodejs] and [pnpm][pnpm].

```sh
pnpm install
pnpm run build
```

[nodejs]: https://nodejs.org/en
[pnpm]: https://pnpm.io
