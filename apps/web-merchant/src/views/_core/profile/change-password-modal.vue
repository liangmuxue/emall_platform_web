<script setup lang="ts">
import { reactive, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { createIconifyIcon } from '@vben/icons';

import { Button, InputPassword, notification } from 'ant-design-vue';

import { changePasswordApi } from '#/api';
import { useAuthStore } from '#/store';

const KeyRound = createIconifyIcon('lucide:key-round');

const authStore = useAuthStore();
const submitting = ref(false);

const form = reactive({
  confirmPassword: '',
  newPassword: '',
  oldPassword: '',
});

const errors = reactive({
  confirmPassword: '',
  newPassword: '',
  oldPassword: '',
});

function resetForm() {
  form.oldPassword = '';
  form.newPassword = '';
  form.confirmPassword = '';
  errors.oldPassword = '';
  errors.newPassword = '';
  errors.confirmPassword = '';
}

function passwordError(value: string) {
  if (value.length < 8) return '新密码至少 8 位';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return '新密码需同时包含字母和数字';
  }
  return '';
}

function validate() {
  errors.oldPassword = form.oldPassword ? '' : '请输入当前密码';
  errors.newPassword = passwordError(form.newPassword);
  if (!form.confirmPassword) {
    errors.confirmPassword = '请再次输入新密码';
  } else if (form.confirmPassword === form.newPassword) {
    errors.confirmPassword = '';
  } else {
    errors.confirmPassword = '两次输入的密码不一致';
  }
  return !errors.oldPassword && !errors.newPassword && !errors.confirmPassword;
}

const [Modal, modalApi] = useVbenModal({
  centered: true,
  class: 'w-[420px]',
  contentClass: 'min-h-0 px-6 pb-3 pt-5',
  destroyOnClose: true,
  footerClass: 'border-t border-border px-6 pb-4 pt-3',
  fullscreenButton: false,
  headerClass: 'px-6 pb-0 pt-6',
  onOpenChange(isOpen) {
    if (isOpen) {
      resetForm();
    }
  },
  overlayBlur: 3,
  title: '修改密码',
});

async function handleSubmit() {
  if (!validate()) return;
  submitting.value = true;
  try {
    await changePasswordApi({
      newPassword: form.newPassword,
      oldPassword: form.oldPassword,
    });
    notification.success({
      description: '请用新密码重新登录',
      duration: 3,
      message: '密码已修改',
    });
    await authStore.logout(false);
  } finally {
    submitting.value = false;
  }
}
</script>
<template>
  <Modal>
    <template #title>
      <div class="flex items-start gap-3 pr-7 !leading-normal">
        <span
          class="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15"
        >
          <KeyRound class="size-[18px]" />
        </span>
        <span class="min-w-0 pt-0.5">
          <span
            class="block text-[15px] font-semibold leading-6 tracking-tight"
          >
            修改密码
          </span>
          <span
            class="mt-0.5 block text-[13px] font-normal leading-5 text-muted-foreground"
          >
            修改成功后会退出登录，请用新密码重新进入。
          </span>
        </span>
      </div>
    </template>

    <div class="flex flex-col gap-4">
      <label class="block">
        <span class="mb-1.5 block text-[13px] font-medium text-foreground/80">
          当前密码
        </span>
        <InputPassword
          v-model:value="form.oldPassword"
          autocomplete="current-password"
          class="merchant-password-field"
          placeholder="请输入当前密码"
          size="large"
          :status="errors.oldPassword ? 'error' : ''"
          @press-enter="handleSubmit"
          @update:value="errors.oldPassword = ''"
        />
        <span
          v-if="errors.oldPassword"
          class="mt-1.5 block text-xs leading-4 text-destructive"
        >
          {{ errors.oldPassword }}
        </span>
      </label>

      <label class="block">
        <span class="mb-1.5 flex items-baseline justify-between">
          <span class="text-[13px] font-medium text-foreground/80">新密码</span>
          <span class="text-xs text-muted-foreground">至少 8 位，含字母和数字</span>
        </span>
        <InputPassword
          v-model:value="form.newPassword"
          autocomplete="new-password"
          class="merchant-password-field"
          placeholder="请输入新密码"
          size="large"
          :status="errors.newPassword ? 'error' : ''"
          @press-enter="handleSubmit"
          @update:value="errors.newPassword = ''"
        />
        <span
          v-if="errors.newPassword"
          class="mt-1.5 block text-xs leading-4 text-destructive"
        >
          {{ errors.newPassword }}
        </span>
      </label>

      <label class="block">
        <span class="mb-1.5 block text-[13px] font-medium text-foreground/80">
          确认新密码
        </span>
        <InputPassword
          v-model:value="form.confirmPassword"
          autocomplete="new-password"
          class="merchant-password-field"
          placeholder="再输入一次新密码"
          size="large"
          :status="errors.confirmPassword ? 'error' : ''"
          @press-enter="handleSubmit"
          @update:value="errors.confirmPassword = ''"
        />
        <span
          v-if="errors.confirmPassword"
          class="mt-1.5 block text-xs leading-4 text-destructive"
        >
          {{ errors.confirmPassword }}
        </span>
      </label>
    </div>

    <template #footer>
      <div class="flex w-full items-center justify-end gap-2">
        <Button
          class="merchant-password-btn"
          :disabled="submitting"
          @click="modalApi.close()"
        >
          <span>取消</span>
        </Button>
        <Button
          type="primary"
          class="merchant-password-btn merchant-password-btn-primary"
          :loading="submitting"
          @click="handleSubmit"
        >
          <span>确认修改</span>
        </Button>
      </div>
    </template>
  </Modal>
</template>

<style>
.merchant-password-field.ant-input-affix-wrapper {
  background: hsl(220deg 20% 97%);
  border-color: hsl(220deg 13% 86%);
  box-shadow: none;
}

.merchant-password-field.ant-input-affix-wrapper .ant-input {
  background: transparent;
}

.dark .merchant-password-field.ant-input-affix-wrapper {
  background: hsl(222deg 14% 17%);
  border-color: hsl(220deg 8% 28%);
}

.merchant-password-field.ant-input-affix-wrapper-focused,
.merchant-password-field.ant-input-affix-wrapper:focus-within {
  border-color: hsl(212deg 100% 45%);
  box-shadow: 0 0 0 3px hsl(212deg 100% 45% / 16%);
}

.merchant-password-btn.ant-btn {
  height: 36px;
  padding: 0 16px;
  letter-spacing: 0;
  border-radius: 8px;
}

.merchant-password-btn-primary.ant-btn {
  min-width: 104px;
}
</style>
