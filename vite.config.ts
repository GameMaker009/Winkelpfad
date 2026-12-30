import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function listDistFiles(dir: string, root: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listDistFiles(full, root));
    } else {
      const rel = path.relative(root, full).split(path.sep).join('/');
      if (rel === 'sw.js' || rel === '.nojekyll' || rel.endsWith('.map')) {
        continue;
      }
      out.push(`./${rel}`);
    }
  }
  return out;
}

export default defineConfig(() => {
  return {
    // Relative base path so the static build works under any GitHub Pages subpath
    // (e.g. https://<user>.github.io/<repo>/) as well as on root domains.
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Stamps dist/sw.js with a content hash and the exact emitted asset list
      // so the PWA works reliably offline from the first visit under any subpath.
      {
        name: 'inject-pwa-precache',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const swPath = path.join(distDir, 'sw.js');
          if (!fs.existsSync(distDir) || !fs.existsSync(swPath)) {
            return;
          }
          const files = ['./', ...listDistFiles(distDir, distDir).sort()];
          const hash = crypto
            .createHash('sha256')
            .update(files.join('|'))
            .update(fs.readFileSync(path.join(distDir, 'index.html')))
            .digest('hex')
            .slice(0, 10);
          const cacheName = `winkelpfad-v${hash}`;
          const rawSw = fs.readFileSync(swPath, 'utf8');
          const stamped = rawSw
            .replace('__WINKELPFAD_CACHE_NAME__', cacheName)
            .replace(
              /\/\*__WINKELPFAD_PRECACHE_URLS__\*\/\s*\[[\s\S]*?\];/,
              `${JSON.stringify(files, null, 2)};`
            );
          fs.writeFileSync(swPath, stamped, 'utf8');
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
