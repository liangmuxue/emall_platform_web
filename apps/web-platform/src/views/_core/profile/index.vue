<script setup lang="ts">
import { ref } from 'vue';

import { Profile } from '@vben/common-ui';
import { useUserStore } from '@vben/stores';

import ProfilePasswordSetting from './password-setting.vue';

const userStore = useUserStore();

const tabsValue = ref('password');

const tabs = ref([
  {
    label: '修改密码',
    value: 'password',
  },
]);
</script>
<template>
  <Profile
    v-model:model-value="tabsValue"
    title="修改密码"
    :user-info="userStore.userInfo"
    :tabs="tabs"
  >
    <template #content>
      <ProfilePasswordSetting />
    </template>
  </Profile>
</template>
