import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';

declare const process: { env: Record<string, string | undefined> };

// BASE_PATH lets the same build run at the domain root (local, most hosts) or under a
// sub-path such as GitHub Pages (https://<user>.github.io/louvre-website/).
const base = process.env.BASE_PATH || '/';

/** Prefix absolute public-folder paths written as string literals in code (e.g. '/images/…') with the base path. */
function publicPathsUnderBase(): Plugin {
  const pattern = /(['"`(=])\/(artwork|images|models|hdri|fonts|icons|audio|play\/|sw\.js|manifest\.webmanifest)/g;
  const prefix = (code: string) => code.replace(pattern, (_m, q: string, p: string) => `${q}${base}${p}`);
  return {
    name: 'public-paths-under-base',
    apply: 'build',
    renderChunk(code) { return base === '/' ? null : { code: prefix(code), map: null }; },
    generateBundle(_o, bundle) {
      if (base === '/') return;
      for (const key in bundle) {
        const file = bundle[key];
        if (file.type === 'asset' && /\.css$/.test(file.fileName) && typeof file.source === 'string') file.source = prefix(file.source);
      }
    },
    transformIndexHtml(html) { return base === '/' ? html : prefix(html); },
  };
}

export default defineConfig({
  base,
  plugins: [react(), publicPathsUnderBase()],
  build: {
    rollupOptions: {
      // Two independent applications: the cinematic website (/) and the game (/play/).
      input: { website: 'index.html', more: 'more/index.html', game: 'play/index.html' },
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
});
