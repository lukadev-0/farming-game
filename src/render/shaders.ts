const response = await fetch(new URL("./shaders.wgsl", import.meta.url));
if (!response.ok)
  throw new Error(`Failed to fetch shaders: ${response.status} ${response.statusText}`);
export const shadersText = await response.text();
