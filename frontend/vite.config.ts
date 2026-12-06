import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { renderTitleIndex } from './src/content/titlesSource.ts';

/* The Exchange API runs beside the dev/preview server (npm run exchange).
   Override the target with EXCHANGE_PROXY_TARGET when it lives elsewhere. */
const apiTarget = process.env.EXCHANGE_PROXY_TARGET ?? 'http://127.0.0.1:8787';

const titleIndexPath = fileURLToPath(new URL('./src/content/titles.ts', import.meta.url));

/**
 * Keep `content/titles.ts` in step with the catalogue — on every build, and
 * in the dev server whenever a file under `content/entries/` changes.
 * `npm run titles` does the same by hand; `content/titles.test.ts` fails if
 * both are forgotten.
 */
function titleIndex(): Plugin {
  const regenerate = (): void => {
    const next = renderTitleIndex();
    if (!existsSync(titleIndexPath) || readFileSync(titleIndexPath, 'utf8') !== next) {
      writeFileSync(titleIndexPath, next);
    }
  };

  return {
    name: 'barbie:title-index',
    buildStart: regenerate,
    configureServer(server) {
      const onCatalogueChange = (file: string): void => {
        if (file.includes('/content/entries/') || file.endsWith('/content/allEntries.ts')) {
          regenerate();
        }
      };
      server.watcher.on('change', onCatalogueChange);
      server.watcher.on('add', onCatalogueChange);
    },
  };
}

export default defineConfig({
  plugins: [titleIndex(), react(), tailwindcss()],
  server: {
    /* bound to every interface so forwarded Codespace ports reach it */
    host: '0.0.0.0',
    port: 5173,
    proxy: { '/api': apiTarget },
  },
  preview: {
    host: '0.0.0.0',
    proxy: { '/api': apiTarget },
  },
});
