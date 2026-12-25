import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = dirname(fileURLToPath(import.meta.url));
const rootIndexHtml = resolve(projectRoot, 'index.html');
const auroraDir = resolve(projectRoot, 'aurora');
const auroraIndexHtml = resolve(auroraDir, 'index.html');
const rootAuroraHtml = resolve(projectRoot, 'aurora.html');

const envEntry = process.env.AURORA_ENTRY?.trim();
const entryFile = envEntry
  ? resolve(projectRoot, envEntry)
  : existsSync(rootIndexHtml)
    ? rootIndexHtml
    : existsSync(auroraIndexHtml)
      ? auroraIndexHtml
      : existsSync(rootAuroraHtml)
        ? rootAuroraHtml
        : rootIndexHtml;

const relToProject = relative(projectRoot, entryFile);
const insideProject =
  relToProject !== '' && !relToProject.startsWith('..') && !isAbsolute(relToProject);
const viteRoot =
  insideProject && dirname(entryFile) !== auroraDir ? projectRoot : dirname(entryFile);

export default {
  root: viteRoot,
  base: './',
  publicDir: false,
  cacheDir: resolve(tmpdir(), 'poke-escape-aurora-vite-cache'),
  build: {
    outDir: resolve(projectRoot, 'dist-aurora'),
    emptyOutDir: true,
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      input: entryFile,
    },
  },
};
