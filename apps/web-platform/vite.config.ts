import { createRequire } from 'node:module';
import path from 'node:path';

import { defineConfig } from '@vben/vite-config';

const require = createRequire(import.meta.url);

/** pnpm 下各 workspace 可能解析到多份 vue-router，导致 RouterLink / useRoute 与 app.use(router) 不是同一实例 */
function resolvePackageDir(name: string) {
  return path.dirname(require.resolve(`${name}/package.json`));
}

export default defineConfig(async () => {
  return {
    application: {},
    vite: {
      resolve: {
        alias: {
          pinia: resolvePackageDir('pinia'),
          vue: resolvePackageDir('vue'),
          'vue-router': resolvePackageDir('vue-router'),
        },
      },
      server: {
        proxy: {
          '/api': {
            changeOrigin: true,
            target: 'http://127.0.0.1:8080',
            ws: true,
          },
        },
      },
    },
  };
});
