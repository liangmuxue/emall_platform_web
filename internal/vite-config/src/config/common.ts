import type { UserConfig } from 'vite';

async function getCommonConfig(): Promise<UserConfig> {
  return {
    build: {
      chunkSizeWarningLimit: 2000,
      reportCompressedSize: false,
      sourcemap: false,
    },
    resolve: {
      dedupe: ['pinia', 'vue', 'vue-router'],
    },
  };
}

export { getCommonConfig };
