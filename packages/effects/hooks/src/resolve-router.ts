import type { RouteLocationNormalizedLoaded, Router } from 'vue-router';

import { getCurrentInstance, reactive, watchEffect } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const emptyRoute: RouteLocationNormalizedLoaded = {
  fullPath: '/',
  hash: '',
  matched: [],
  meta: { title: '' },
  name: undefined,
  params: {},
  path: '/',
  query: {},
  redirectedFrom: undefined,
};

/**
 * 与 app.use(router) / RouterView 一致的 Router 实例。
 * 生产构建若打进多份 vue-router，useRouter() 可能是「另一份」实例。
 */
function resolveAppRouter(): Router | undefined {
  const instance = getCurrentInstance();
  const appRouter = instance?.appContext.config.globalProperties.$router;
  if (typeof appRouter?.getRoutes === 'function') {
    return appRouter;
  }

  try {
    const fromComposable = useRouter();
    if (typeof fromComposable?.getRoutes === 'function') {
      return fromComposable;
    }
  } catch {
    // ignore
  }

  return undefined;
}

/** 与 RouterView 同步的当前路由（Reactive，用法同 useRoute()） */
function useLayoutRoute(): RouteLocationNormalizedLoaded {
  const router = resolveAppRouter();
  if (router) {
    const route = reactive({
      ...router.currentRoute.value,
    });
    watchEffect(() => {
      Object.assign(route, router.currentRoute.value);
    });
    return route;
  }

  try {
    const injected = useRoute();
    if (injected?.path) {
      return injected;
    }
  } catch {
    // ignore
  }

  return emptyRoute;
}

function useLayoutRouter(): Router {
  const router = resolveAppRouter();
  if (router) {
    return router;
  }
  return useRouter();
}

export { emptyRoute, resolveAppRouter, useLayoutRoute, useLayoutRouter };
