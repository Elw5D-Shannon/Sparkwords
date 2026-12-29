import esbuild from 'esbuild';
import { builtinModules } from 'node:module';
import process from 'node:process';

const mode = process.argv[2];
const prod = mode === 'production';
const testOnly = mode === 'test';
const external = ['obsidian', 'electron', '@codemirror/*', ...builtinModules];

const pluginCtx = esbuild.context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  external,
  format: 'cjs',
  target: 'es2021',
  logLevel: 'info',
  sourcemap: prod ? false : 'inline',
  treeShaking: true,
  minify: prod,
  outfile: 'main.js'
});

const previewCtx = esbuild.context({
  entryPoints: ['src/preview.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2021',
  logLevel: 'info',
  sourcemap: prod ? false : 'inline',
  outfile: 'out/preview.js'
});

const coreCtx = esbuild.context({
  entryPoints: ['src/core.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'es2021',
  logLevel: 'info',
  sourcemap: prod ? false : 'inline',
  outfile: 'out/core.cjs'
});

const contexts = await Promise.all([pluginCtx, previewCtx, coreCtx]);

if (testOnly) {
  const core = await coreCtx;
  await core.rebuild();
  await core.dispose();
  process.exit(0);
}

if (prod) {
  await Promise.all(contexts.map((ctx) => ctx.rebuild()));
  await Promise.all(contexts.map((ctx) => ctx.dispose()));
} else {
  await Promise.all(contexts.map((ctx) => ctx.watch()));
}
