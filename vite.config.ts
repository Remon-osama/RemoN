import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

function singleFileInlinePlugin(): Plugin {
  return {
    name: 'single-file-inline',
    enforce: 'post',
    apply: 'build',
    generateBundle(_options, bundle) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || htmlAsset.type !== 'asset') return;

      let html =
        typeof htmlAsset.source === 'string'
          ? htmlAsset.source
          : new TextDecoder().decode(htmlAsset.source);

      const cssKeys: string[] = [];
      const jsKeys: string[] = [];

      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          cssKeys.push(fileName);
        } else if (item.type === 'chunk' && fileName.endsWith('.js')) {
          jsKeys.push(fileName);
        }
      }

      for (const cssFile of cssKeys) {
        const asset = bundle[cssFile];
        if (!asset || asset.type !== 'asset') continue;
        const cssText =
          typeof asset.source === 'string'
            ? asset.source
            : new TextDecoder().decode(asset.source);
        const escapedName = cssFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkRegex = new RegExp(
          `<link[^>]*rel=["']stylesheet["'][^>]*href=["'][^"']*${escapedName}["'][^>]*\\/?>`,
          'gi'
        );
        html = html.replace(linkRegex, '');
        const safeCss = cssText.replace(/<\/style/gi, '<\\/style');
        html = html.replace('</head>', () => `<style>${safeCss}</style>\n  </head>`);
        delete bundle[cssFile];
      }

      // Strip any modulepreload hints for inlined chunks
      html = html.replace(/<link[^>]*rel=["']modulepreload["'][^>]*\/?>/gi, '');

      for (const jsFile of jsKeys) {
        const chunk = bundle[jsFile];
        if (!chunk || chunk.type !== 'chunk') continue;
        const escapedName = jsFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const scriptRegex = new RegExp(
          `<script[^>]*type=["']module["'][^>]*src=["'][^"']*${escapedName}["'][^>]*><\\/script>`,
          'gi'
        );
        html = html.replace(scriptRegex, '');
        const safeJs = chunk.code.replace(/<\/(script)/gi, '<\\/$1');
        html = html.replace('</body>', () => `<script type="module">\n${safeJs}\n</script>\n  </body>`);
        delete bundle[jsFile];
      }

      htmlAsset.source = html;
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      singleFileInlinePlugin(),
    ],
    build: {
      assetsInlineLimit: 100_000_000,
      cssCodeSplit: false,
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
    resolve: {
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
