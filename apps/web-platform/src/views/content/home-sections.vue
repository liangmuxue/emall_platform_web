<script lang="ts" setup>
import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import {
  Button,
  Card,
  Input,
  message,
  Select,
  Spin,
  Switch,
} from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Section = {
  hidden: boolean;
  key: string;
  sortNo: number;
  title: string;
};

type Banner = {
  key: string;
  linkType: 'H5' | 'MINI';
  linkUrl: string;
  picture: string;
};

const MINI_PAGES = [
  { label: '首页', value: '/pages/home/home' },
  { label: '健康商城', value: '/pages/shop/shop' },
  { label: '健康顾问', value: '/pages/consultant/consultant' },
  { label: '购物车', value: '/pages/cart/cart' },
  { label: '我的', value: '/pages/profile/profile' },
  { label: '健康档案', value: '/pages/health/health' },
  { label: '科普视频', value: '/pages/videos/videos' },
  { label: '专题列表', value: '/pages/topics/topics' },
  { label: '健康咨询', value: '/pages/notices/notices' },
  { label: '积分', value: '/pages/points/points' },
  { label: '邀请', value: '/pages/invite/invite' },
  { label: '收货地址', value: '/pages/address/address' },
  { label: '自提点', value: '/pages/pickup/pickup' },
  { label: '报告解读', value: '/pages/report/report' },
  { label: '家人关怀', value: '/pages/family/family' },
  { label: '直播', value: '/pages/live/live' },
];

const rows = ref<Section[]>([]);
const saved = ref<Section[]>([]);
const banners = ref<Banner[]>([]);
const savedBanners = ref<Banner[]>([]);
const loading = ref(false);
const saving = ref(false);
const uploadingIndex = ref(-1);
const bannerInput = ref<HTMLInputElement | null>(null);
let pending: null | Section[] = null;
let uploadTarget = -1;

function snapshot(list: Section[]) {
  return list.map((item) => ({ ...item, title: item.title.trim() }));
}

function sameRows(left: Section[], right: Section[]) {
  return (
    left.length === right.length &&
    left.every((item, index) => {
      const other = right[index];
      return (
        other &&
        item.key === other.key &&
        item.hidden === other.hidden &&
        item.title.trim() === other.title.trim()
      );
    })
  );
}

function miniPageValue(url: string) {
  return MINI_PAGES.some((item) => item.value === url) ? url : 'custom';
}

function bannerPreview(url: string) {
  if (!url || url.startsWith('/assets/')) return '';
  return url;
}

function bannerLabel(index: number) {
  return `第 ${index + 1} 张`;
}

async function load() {
  loading.value = true;
  try {
    const [sections, bannerRows] = await Promise.all([
      requestClient.get<Section[]>('/home-sections'),
      requestClient.get<Banner[]>('/home-banners'),
    ]);
    rows.value = sections;
    saved.value = snapshot(rows.value);
    banners.value = bannerRows;
    savedBanners.value = bannerRows.map((item) => ({ ...item }));
  } finally {
    loading.value = false;
  }
}

async function saveBanners() {
  const prepared = banners.value.map((item) => ({
    ...item,
    linkUrl: item.linkUrl.trim(),
    picture: (item.picture || '').trim(),
  }));
  const missingImage = prepared.find((item) => !item.picture);
  if (missingImage) {
    message.warning('请上传横幅图片');
    return;
  }
  const invalid = prepared.find((item) => {
    if (item.linkType === 'H5') return !/^https:\/\/.+/i.test(item.linkUrl);
    return !item.linkUrl.startsWith('/pages/');
  });
  if (invalid) {
    message.warning(
      invalid.linkType === 'H5'
        ? 'H5 地址需以 https:// 开头'
        : '小程序页面路径需以 /pages/ 开头',
    );
    return;
  }
  if (
    prepared.length === savedBanners.value.length &&
    prepared.every((item, index) => {
      const other = savedBanners.value[index];
      return (
        other &&
        item.key === other.key &&
        item.linkType === other.linkType &&
        item.linkUrl === other.linkUrl &&
        item.picture === other.picture
      );
    })
  ) {
    return;
  }
  saving.value = true;
  try {
    banners.value = await requestClient.put<Banner[]>('/home-banners', {
      banners: prepared.map((item) => ({
        key: item.key,
        linkType: item.linkType,
        linkUrl: item.linkUrl,
        picture: item.picture,
      })),
    });
    savedBanners.value = banners.value.map((item) => ({ ...item }));
    message.success('首页横幅已保存');
  } catch {
    await load();
  } finally {
    saving.value = false;
  }
}

function changeBannerType(index: number, linkType: 'H5' | 'MINI') {
  const current = banners.value[index];
  if (!current) return;
  let linkUrl = current.linkUrl;
  if (linkType === 'H5' && current.linkType !== 'H5') linkUrl = 'https://';
  if (linkType === 'MINI' && current.linkType !== 'MINI') {
    linkUrl = '/pages/consultant/consultant';
  }
  banners.value[index] = {
    ...current,
    linkType,
    linkUrl,
  };
  if (linkType === 'MINI') void saveBanners();
}

function changeMiniPage(index: number, value: string) {
  const current = banners.value[index];
  if (!current) return;
  banners.value[index] = {
    ...current,
    linkUrl: value === 'custom' ? '/pages/' : value,
  };
  if (value !== 'custom') void saveBanners();
}

function addBanner() {
  if (banners.value.length >= 10) {
    message.warning('首页横幅最多 10 张');
    return;
  }
  banners.value = [
    ...banners.value,
    {
      key: `n${Date.now()}`,
      linkType: 'MINI',
      linkUrl: '/pages/shop/shop',
      picture: '',
    },
  ];
}

function removeBanner(index: number) {
  if (banners.value.length <= 1) {
    message.warning('至少保留 1 张横幅');
    return;
  }
  banners.value = banners.value.filter((_, itemIndex) => itemIndex !== index);
  void saveBanners();
}

function moveBanner(index: number, step: number) {
  const target = index + step;
  if (target < 0 || target >= banners.value.length) return;
  const next = [...banners.value];
  const current = next[index];
  const swap = next[target];
  if (!current || !swap) return;
  next[index] = swap;
  next[target] = current;
  banners.value = next;
  void saveBanners();
}

function pickBannerImage(index: number) {
  uploadTarget = index;
  bannerInput.value?.click();
}

function checkBannerImage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    message.warning('横幅图片仅支持 JPG、PNG 或 WebP');
    return false;
  }
  if (file.size > 5 * 1024 * 1024) {
    message.warning('横幅图片不能超过 5MB');
    return false;
  }
  return true;
}

async function onBannerImage(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  const index = uploadTarget;
  input.value = '';
  uploadTarget = -1;
  const current = banners.value[index];
  if (!file || !current || !checkBannerImage(file)) return;
  uploadingIndex.value = index;
  try {
    const result = await requestClient.upload<{ url: string }>(
      '/content-files',
      { file, kind: 'cover' },
      { timeout: 60_000 },
    );
    banners.value[index] = { ...current, picture: result.url };
    await saveBanners();
  } catch {
    message.warning('横幅图片上传失败');
  } finally {
    uploadingIndex.value = -1;
  }
}

async function save(next: Section[]) {
  const prepared = snapshot(next);
  const invalid = prepared.find(
    (item) => !item.title || item.title.length > 40,
  );
  if (invalid) {
    message.warning('板块标题请填写 1 到 40 个字');
    await load();
    return;
  }
  if (sameRows(prepared, saved.value)) return;
  if (saving.value) {
    pending = prepared;
    return;
  }
  saving.value = true;
  try {
    rows.value = await requestClient.put<Section[]>('/home-sections', {
      sections: prepared.map((item) => ({
        hidden: item.hidden,
        key: item.key,
        title: item.title,
      })),
    });
    saved.value = snapshot(rows.value);
    message.success('首页板块已保存');
  } catch {
    await load();
  } finally {
    saving.value = false;
    if (pending) {
      const again = pending;
      pending = null;
      void save(again);
    }
  }
}

function move(index: number, step: number) {
  const target = index + step;
  if (target < 0 || target >= rows.value.length) return;
  const next = [...rows.value];
  const current = next[index];
  const swap = next[target];
  if (!current || !swap) return;
  next[index] = swap;
  next[target] = current;
  void save(next);
}

function toggle(index: number, hidden: boolean) {
  const next = rows.value.map((item, itemIndex) =>
    itemIndex === index ? { ...item, hidden } : item,
  );
  void save(next);
}

function saveTitle() {
  void save(rows.value);
}

onMounted(() => {
  void load();
});
</script>

<template>
  <Page
    description="首页横幅都是图片，可以新增、删除、调整顺序、更换图片，并设置点击后跳到小程序页面或 H5 页面。下面这些板块可以改标题、调整上下顺序，也可以隐藏。"
    title="首页板块"
  >
    <Spin :spinning="loading || saving">
      <Card class="banner-card" title="首页横幅">
        <template #extra>
          <Button type="primary" @click="addBanner">新增横幅</Button>
        </template>
        <input
          ref="bannerInput"
          accept="image/jpeg,image/png,image/webp"
          class="banner-file"
          type="file"
          @change="onBannerImage"
        />
        <div
          v-for="(banner, index) in banners"
          :key="banner.key"
          class="banner-row"
        >
          <button
            class="banner-preview"
            type="button"
            @click="pickBannerImage(index)"
          >
            <img
              v-if="bannerPreview(banner.picture)"
              alt=""
              :src="bannerPreview(banner.picture)"
            />
            <span v-else>{{
              uploadingIndex === index ? '上传中' : '上传图片'
            }}</span>
          </button>
          <div class="section-copy">
            <b>{{ bannerLabel(index) }}</b>
            <small>点击图片可更换，建议做成整张横幅图</small>
          </div>
          <div class="banner-actions">
            <Select
              :value="banner.linkType"
              :options="[
                { label: '小程序页面', value: 'MINI' },
                { label: 'H5 页面', value: 'H5' },
              ]"
              style="width: 140px"
              @change="
                (value) => changeBannerType(index, value as 'H5' | 'MINI')
              "
            />
            <Select
              v-if="banner.linkType === 'MINI'"
              :value="miniPageValue(banner.linkUrl)"
              :options="[
                ...MINI_PAGES,
                { label: '自定义路径', value: 'custom' },
              ]"
              style="width: 180px"
              @change="(value) => changeMiniPage(index, String(value))"
            />
            <Input
              v-if="
                banner.linkType === 'H5' ||
                miniPageValue(banner.linkUrl) === 'custom'
              "
              v-model:value="banner.linkUrl"
              :placeholder="
                banner.linkType === 'H5'
                  ? 'https://'
                  : '/pages/product/product?id='
              "
              @blur="saveBanners"
              @press-enter="saveBanners"
            />
            <Button :disabled="index === 0" @click="moveBanner(index, -1)">
              上移
            </Button>
            <Button
              :disabled="index === banners.length - 1"
              @click="moveBanner(index, 1)"
            >
              下移
            </Button>
            <Button
              danger
              :disabled="banners.length <= 1"
              @click="removeBanner(index)"
            >
              删除
            </Button>
          </div>
        </div>
      </Card>
      <Card>
        <div class="fixed-row">
          <div>
            <b>顶部横幅</b>
            <small>始终在首页最上面，里面的图片可以新增、删除和调整顺序</small>
          </div>
          <span>固定显示</span>
        </div>
        <div v-for="(row, index) in rows" :key="row.key" class="section-row">
          <div class="section-copy">
            <Input
              v-model:value="row.title"
              :disabled="saving"
              :maxlength="40"
              placeholder="板块标题"
              @blur="saveTitle"
              @press-enter="saveTitle"
            />
            <small>{{ row.hidden ? '首页不显示' : '首页显示' }}</small>
          </div>
          <div class="section-actions">
            <Button :disabled="index === 0" @click="move(index, -1)">
              上移
            </Button>
            <Button
              :disabled="index === rows.length - 1"
              @click="move(index, 1)"
            >
              下移
            </Button>
            <Switch
              :checked="!row.hidden"
              checked-children="显示"
              un-checked-children="隐藏"
              @change="(checked) => toggle(index, !checked)"
            />
          </div>
        </div>
      </Card>
    </Spin>
  </Page>
</template>

<style scoped>
.fixed-row,
.section-row {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  padding: 16px 4px;
}

.fixed-row {
  border-bottom: 1px solid #e7eef8;
}

.section-row + .section-row {
  border-top: 1px solid #eef2f6;
}

.fixed-row b {
  display: block;
  font-size: 15px;
  color: #1f2d46;
}

.fixed-row small,
.section-copy small {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #8b98ab;
}

.fixed-row span {
  font-size: 13px;
  font-weight: 600;
  color: #3d5c55;
}

.section-copy {
  flex: 1;
  min-width: 0;
}

.section-copy :deep(.ant-input) {
  max-width: 280px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2d46;
}

.section-actions,
.banner-actions {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
}

.banner-card {
  margin-bottom: 16px;
}

.banner-file {
  display: none;
}

.banner-preview {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 168px;
  height: 72px;
  padding: 0;
  overflow: hidden;
  color: #5b6b7c;
  cursor: pointer;
  background: #f4f7f9;
  border: 1px solid #d9e3ea;
  border-radius: 10px;
}

.banner-preview img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.banner-row {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  padding: 16px 4px;
}

.banner-row + .banner-row {
  border-top: 1px solid #eef2f6;
}

.banner-row b {
  display: block;
  font-size: 15px;
  color: #1f2d46;
}

.banner-actions {
  flex-wrap: wrap;
  justify-content: flex-end;
}

.banner-actions :deep(.ant-input) {
  width: 280px;
}
</style>
