import { useTabbarStore } from '@vben/stores';

import { useLayoutRouter } from './resolve-router';

export function useRefresh() {
  const router = useLayoutRouter();
  const tabbarStore = useTabbarStore();

  async function refresh() {
    await tabbarStore.refresh(router);
  }

  return {
    refresh,
  };
}
