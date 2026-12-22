// Wrangler bundles a .wasm import as a precompiled module.
declare module '~/lib/generated/wpilibc/wpilibc_wasm.wasm' {
  const module: WebAssembly.Module;
  export default module;
}
