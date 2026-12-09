import { ref } from 'vue';

/** 布局里的修改密码弹窗监听这个计数，页面和菜单都能打开它。 */
export const changePasswordOpenTick = ref(0);

export function openChangePassword() {
  changePasswordOpenTick.value += 1;
}
