import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function runBuild() {
  console.log('🚀 Starting CodeBridge Extension Build...');

  // 1. Build Popup and Options HTML pages
  console.log('\n📦 Step 1: Building HTML pages (Popup & Options)...');
  await build({
    root: rootDir,
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
      'process.env': '{}'
    },
    plugins: [react(), tailwindcss()],
    build: {
      outDir: resolve(rootDir, 'dist'),
      emptyOutDir: true, // clear dist directory on first build
      rollupOptions: {
        input: {
          popup: resolve(rootDir, 'popup.html'),
          options: resolve(rootDir, 'options.html'),
        },
        output: {
          entryFileNames: 'assets/[name].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
        }
      }
    }
  });

  // 2. Build Content Script (React + Tailwind CSS)
  console.log('\n📦 Step 2: Building Content Script...');
  await build({
    root: rootDir,
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
      'process.env': '{}'
    },
    plugins: [react(), tailwindcss()],
    build: {
      outDir: resolve(rootDir, 'dist'),
      emptyOutDir: false,
      lib: {
        entry: resolve(rootDir, 'src/content/content.tsx'),
        name: 'content',
        formats: ['iife'],
        fileName: () => 'content.js',
      },
      rollupOptions: {
        output: {
          extend: true,
          assetFileNames: (assetInfo) => {
            if (assetInfo.name && assetInfo.name.endsWith('.css')) {
              return 'assets/content.css';
            }
            return '[name].[ext]';
          }
        }
      }
    }
  });

  // 3. Build Background Script (Plain TypeScript)
  console.log('\n📦 Step 3: Building Background Service Worker...');
  await build({
    root: rootDir,
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
      'process.env': '{}'
    },
    build: {
      outDir: resolve(rootDir, 'dist'),
      emptyOutDir: false,
      lib: {
        entry: resolve(rootDir, 'src/background/background.ts'),
        name: 'background',
        formats: ['iife'],
        fileName: () => 'background.js',
      }
    }
  });

  // 4. Copy public assets (e.g. manifest.json)
  console.log('\n🚚 Step 4: Copying manifest.json and other public files...');
  const publicDir = resolve(rootDir, 'public');
  const distDir = resolve(rootDir, 'dist');
  
  if (fs.existsSync(publicDir)) {
    const files = fs.readdirSync(publicDir);
    for (const file of files) {
      const srcPath = resolve(publicDir, file);
      const destPath = resolve(distDir, file);
      fs.copyFileSync(srcPath, destPath);
      console.log(`Copied public/${file} -> dist/${file}`);
    }
  }

  console.log('\n✨ CodeBridge Extension Build Complete!');
}

runBuild().catch((err) => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});
