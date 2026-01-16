import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Plugin to copy manifest and static files to dist
const copyManifestPlugin = () => ({
  name: 'copy-manifest',
  closeBundle() {
    const distDir = resolve(__dirname, 'dist');
    const publicDir = resolve(__dirname, 'public');

    // Copy manifest.json
    copyFileSync(resolve(publicDir, 'manifest.json'), resolve(distDir, 'manifest.json'));

    // Copy icons directory
    const srcIconsDir = resolve(publicDir, 'icons');
    const destIconsDir = resolve(distDir, 'icons');
    if (!existsSync(destIconsDir)) {
      mkdirSync(destIconsDir, { recursive: true });
    }
    if (existsSync(srcIconsDir)) {
      readdirSync(srcIconsDir).forEach((file) => {
        copyFileSync(resolve(srcIconsDir, file), resolve(destIconsDir, file));
      });
    }

    // Create styles folder and copy content.css
    const stylesDir = resolve(distDir, 'styles');
    if (!existsSync(stylesDir)) {
      mkdirSync(stylesDir, { recursive: true });
    }
    const contentCssSrc = resolve(__dirname, 'src/content/content.css');
    if (existsSync(contentCssSrc)) {
      copyFileSync(contentCssSrc, resolve(stylesDir, 'content.css'));
    }

    // Move sidebar HTML from src/sidebar to sidebar and fix paths
    const srcSidebarDir = resolve(distDir, 'src/sidebar');
    const destSidebarDir = resolve(distDir, 'sidebar');
    if (existsSync(srcSidebarDir)) {
      if (!existsSync(destSidebarDir)) {
        mkdirSync(destSidebarDir, { recursive: true });
      }
      readdirSync(srcSidebarDir).forEach((file) => {
        const srcPath = resolve(srcSidebarDir, file);
        const destPath = resolve(destSidebarDir, file);
        if (!existsSync(destPath)) {
          renameSync(srcPath, destPath);
        }
      });
      // Clean up src folder
      rmSync(resolve(distDir, 'src'), { recursive: true, force: true });

      // Fix paths in index.html (change ../../sidebar/ to ./)
      const htmlPath = resolve(destSidebarDir, 'index.html');
      if (existsSync(htmlPath)) {
        let html = readFileSync(htmlPath, 'utf-8');
        html = html.replace(/\.\.\/\.\.\/sidebar\//g, './');
        writeFileSync(htmlPath, html);
      }
    }
  },
});

export default defineConfig({
  plugins: [react(), copyManifestPlugin()],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        sidebar: resolve(__dirname, 'src/sidebar/index.html'),
        content: resolve(__dirname, 'src/content/index.ts'),
        background: resolve(__dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'content') return 'content.js';
          if (chunkInfo.name === 'background') return 'background.js';
          return 'sidebar/[name].js';
        },
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          const name = assetInfo.name || '';
          if (name.endsWith('.css')) {
            if (name.includes('content')) {
              return 'styles/content.css';
            }
            return 'sidebar/[name][extname]';
          }
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
    minify: process.env.NODE_ENV === 'production',
    sourcemap: process.env.NODE_ENV === 'development',
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
  },
});
