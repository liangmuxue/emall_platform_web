import { useAppConfig } from '@vben/hooks';
import { preferences } from '@vben/preferences';
import { useAccessStore } from '@vben/stores';

const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);

export async function uploadMerchantImage(file: File): Promise<string> {
  const accessStore = useAccessStore();
  const token = accessStore.accessToken;
  if (!token) {
    throw new Error('请先登录');
  }
  const formData = new FormData();
  formData.append('file', file);
  const response = await fetch(`${apiURL}/uploads`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Accept-Language': preferences.app.locale,
    },
    body: formData,
  });
  let payload: { code?: number; data?: { url?: string }; message?: string };
  try {
    payload = await response.json();
  } catch {
    throw new Error('上传失败，服务返回异常');
  }
  if (!response.ok || payload.code !== 0 || !payload.data?.url) {
    throw new Error(payload.message || `上传失败（HTTP ${response.status}）`);
  }
  return payload.data.url;
}
