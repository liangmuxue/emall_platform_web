<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';

import { useTabbarStore } from '@vben/stores';

import { openChangePassword } from './open';

const router = useRouter();
const tabbarStore = useTabbarStore();

onMounted(async () => {
  openChangePassword();
  const current = router.currentRoute.value.fullPath;
  await tabbarStore.closeTabByKey(current, router);
  if (router.currentRoute.value.path === '/profile') {
    await router.replace('/dashboard/analytics');
  }
});
</script>
<template>
  <span class="hidden"></span>
</template>
