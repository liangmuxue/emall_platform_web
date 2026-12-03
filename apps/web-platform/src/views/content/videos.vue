<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';

import { Page } from '@vben/common-ui';
import { VbenTiptap } from '@vben/plugins/tiptap';

import {
  Button,
  Card,
  Empty,
  Form,
  FormItem,
  Input,
  message,
  Modal,
  Radio,
  Select,
  Spin,
  Switch,
  Tag,
} from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Video = {
  category: string;
  content: string;
  coverUrl: string;
  durationSec: null | number;
  homeShow: boolean;
  id: number;
  mediaUrl: string;
  rowKey: string;
  speaker: string;
  status: string;
  statusName: string;
  summary: string;
  title: string;
  type: string;
};

const categories = [
  { label: '三高管理', value: 'PRESSURE' },
  { label: '营养饮食', value: 'DIET' },
  { label: '睡眠养护', value: 'SLEEP' },
  { label: '商城介绍', value: 'MALL' },
  { label: '健康科普', value: 'GENERAL' },
];

const homeOptions = [
  { label: '首页也会展示', value: 'HOME' },
  { label: '只在健康课堂', value: 'CLASS' },
];

const rows = ref<Video[]>([]);
const loading = ref(false);
const saving = ref(false);
const open = ref(false);
const actingId = ref(0);
const keyword = ref('');
const categoryFilter = ref<string>();
const homeFilter = ref<string>();
const statusFilter = ref('ALL');
const coverBroken = ref(false);
const failedCovers = ref<number[]>([]);
const coverInput = ref<HTMLInputElement>();
const videoInput = ref<HTMLInputElement>();
const coverUploading = ref(false);
const videoUploading = ref(false);
const editorTick = ref(0);
const imageUpload = {
  accept: 'image/jpeg,image/png,image/webp',
  maxSize: 5 * 1024 * 1024,
  upload: (file: File) => uploadContentFile(file, 'cover'),
};

const form = reactive({
  category: 'GENERAL',
  content: '',
  coverUrl: '',
  durationSec: null as null | number,
  id: 0,
  homeShow: false,
  mediaUrl: '',
  speaker: '',
  status: 'PUBLISHED',
  summary: '',
  title: '',
});

const counts = computed(() => ({
  all: rows.value.length,
  draft: rows.value.filter((item) => item.status === 'DRAFT').length,
  offline: rows.value.filter((item) => item.status === 'OFFLINE').length,
  published: rows.value.filter((item) => item.status === 'PUBLISHED').length,
}));

const visible = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  return rows.value.filter((item) => {
    if (statusFilter.value !== 'ALL' && item.status !== statusFilter.value) {
      return false;
    }
    if (categoryFilter.value && item.category !== categoryFilter.value) {
      return false;
    }
    if (homeFilter.value === 'HOME' && !item.homeShow) {
      return false;
    }
    if (homeFilter.value === 'CLASS' && item.homeShow) {
      return false;
    }
    if (!query) {
      return true;
    }
    return [item.title, item.summary, item.speaker]
      .join(' ')
      .toLowerCase()
      .includes(query);
  });
});

const emptyText = computed(() =>
  rows.value.length > 0 ? '没有符合条件的视频' : '还没有科普视频',
);

const homeHint = computed(() => {
  const current = rows.value.find((item) => item.homeShow);
  if (form.homeShow && current && current.id === form.id) {
    return '这条已经在首页展示。首页同时只放一条。';
  }
  if (current && current.id !== form.id) {
    return form.homeShow
      ? `打开后会换成这一条，「${current.title}」不再出现在首页。`
      : `首页现在是「${current.title}」。同时只放一条。`;
  }
  return '首页同时只放一条。打开后，其他视频会自动关掉。';
});

function labelOf(options: { label: string; value: string }[], value: string) {
  return options.find((item) => item.value === value)?.label || '未分类';
}

function clock(seconds?: null | number) {
  if (seconds === null || seconds === undefined || seconds < 0) {
    return '';
  }
  const minute = Math.floor(seconds / 60);
  const second = seconds % 60;
  return `${minute}:${String(second).padStart(2, '0')}`;
}

function statusColor(status: string) {
  if (status === 'PUBLISHED') {
    return 'success';
  }
  if (status === 'DRAFT') {
    return 'warning';
  }
  return 'default';
}

function resetForm() {
  form.id = 0;
  form.title = '';
  form.summary = '';
  form.content = '';
  form.coverUrl = '';
  form.mediaUrl = '';
  form.durationSec = null;
  form.speaker = '';
  form.category = 'GENERAL';
  form.homeShow = false;
  form.status = 'PUBLISHED';
  coverBroken.value = false;
}

async function load() {
  loading.value = true;
  try {
    const all = await requestClient.get<Video[]>('/contents');
    rows.value = all.filter((item) => item.type === 'VIDEO');
    failedCovers.value = [];
  } finally {
    loading.value = false;
  }
}

function create() {
  resetForm();
  editorTick.value += 1;
  open.value = true;
}

function edit(row: Video) {
  form.id = row.id;
  form.title = row.title || '';
  form.summary = row.summary || '';
  form.content = row.content || '';
  form.coverUrl = row.coverUrl || '';
  form.mediaUrl = row.mediaUrl || '';
  form.durationSec = row.durationSec;
  form.speaker = row.speaker || '';
  form.category = row.category || 'GENERAL';
  form.homeShow = Boolean(row.homeShow);
  form.status = row.status || 'PUBLISHED';
  coverBroken.value = false;
  editorTick.value += 1;
  open.value = true;
}

async function uploadContentFile(file: File, kind: 'cover' | 'video') {
  const result = await requestClient.upload<{ url: string }>(
    '/content-files',
    { file, kind },
    { timeout: 300_000 },
  );
  return result.url;
}

function checkCover(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    message.warning('封面仅支持 JPG、PNG 或 WebP');
    return false;
  }
  if (file.size > 5 * 1024 * 1024) {
    message.warning('封面不能超过 5MB');
    return false;
  }
  return true;
}

function checkVideo(file: File) {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  const allowed =
    type === 'video/mp4' ||
    type === 'video/webm' ||
    name.endsWith('.mp4') ||
    name.endsWith('.webm');
  if (!allowed) {
    message.warning('请上传 MP4 或 WebM 视频');
    return false;
  }
  if (file.size > 200 * 1024 * 1024) {
    message.warning('视频不能超过 200MB');
    return false;
  }
  return true;
}

function readDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.addEventListener(
      'loadedmetadata',
      () => {
        const seconds = Math.round(video.duration);
        URL.revokeObjectURL(url);
        if (!Number.isFinite(seconds) || seconds < 0) {
          reject(new Error('duration'));
          return;
        }
        resolve(seconds);
      },
      { once: true },
    );
    video.addEventListener(
      'error',
      () => {
        URL.revokeObjectURL(url);
        reject(new Error('duration'));
      },
      { once: true },
    );
    video.src = url;
  });
}

async function onCover(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !checkCover(file)) {
    return;
  }
  coverUploading.value = true;
  try {
    form.coverUrl = await uploadContentFile(file, 'cover');
    coverBroken.value = false;
  } finally {
    coverUploading.value = false;
  }
}

async function onVideo(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !checkVideo(file)) {
    return;
  }
  videoUploading.value = true;
  try {
    const duration = await readDuration(file);
    const url = await uploadContentFile(file, 'video');
    form.mediaUrl = url;
    form.durationSec = duration;
  } catch (error) {
    if (error instanceof Error && error.message === 'duration') {
      message.warning('这个视频读不出时长，请换成 MP4 后再上传');
    }
  } finally {
    videoUploading.value = false;
  }
}

async function save() {
  if (coverUploading.value || videoUploading.value) {
    message.warning('文件还在上传');
    throw new Error('invalid');
  }
  if (!form.title.trim()) {
    message.warning('请填写标题');
    throw new Error('invalid');
  }
  const body = {
    category: form.category,
    content: form.content,
    coverUrl: form.coverUrl,
    durationSec: form.durationSec ?? undefined,
    mediaUrl: form.mediaUrl,
    homeShow: form.homeShow,
    speaker: form.speaker,
    status: form.status,
    summary: form.summary,
    title: form.title.trim(),
    type: 'VIDEO',
  };
  saving.value = true;
  try {
    await (form.id
      ? requestClient.put(`/contents/VIDEO/${form.id}`, body)
      : requestClient.post('/contents', body));
    message.success(form.id ? '已保存' : '已发布');
    open.value = false;
    await load();
  } finally {
    saving.value = false;
  }
}

async function changeStatus(row: Video, status: 'OFFLINE' | 'PUBLISHED') {
  actingId.value = row.id;
  try {
    await requestClient.post(`/contents/VIDEO/${row.id}/status`, { status });
    message.success(status === 'PUBLISHED' ? '已发布' : '已下线');
    await load();
  } finally {
    actingId.value = 0;
  }
}

function markCoverFailed(id: number) {
  if (!failedCovers.value.includes(id)) {
    failedCovers.value = [...failedCovers.value, id];
  }
}

watch(
  () => form.coverUrl,
  () => {
    coverBroken.value = false;
  },
);

onMounted(() => {
  void load();
});
</script>

<template>
  <Page
    description="已发布的视频都会进入健康课堂。首页同时只展示一条。看完领积分仍是每天一次。"
    title="科普视频"
  >
    <div class="video-page">
      <div class="metrics">
        <button
          class="metric all"
          :class="{ on: statusFilter === 'ALL' }"
          type="button"
          @click="statusFilter = 'ALL'"
        >
          <span>全部</span>
          <b>{{ counts.all }}</b>
          <small>课堂里的全部科普视频</small>
        </button>
        <button
          class="metric sale"
          :class="{ on: statusFilter === 'PUBLISHED' }"
          type="button"
          @click="statusFilter = 'PUBLISHED'"
        >
          <span>已发布</span>
          <b>{{ counts.published }}</b>
          <small>顾客可以在健康课堂看到</small>
        </button>
        <button
          class="metric warn"
          :class="{ on: statusFilter === 'DRAFT' }"
          type="button"
          @click="statusFilter = 'DRAFT'"
        >
          <span>草稿</span>
          <b>{{ counts.draft }}</b>
          <small>还没有对外展示</small>
        </button>
        <button
          class="metric reject"
          :class="{ on: statusFilter === 'OFFLINE' }"
          type="button"
          @click="statusFilter = 'OFFLINE'"
        >
          <span>已下线</span>
          <b>{{ counts.offline }}</b>
          <small>课堂和首页都不再展示</small>
        </button>
      </div>

      <Card>
        <div class="filters">
          <Input
            v-model:value="keyword"
            allow-clear
            class="filter-search"
            placeholder="搜索标题、摘要或讲师"
          />
          <Select
            v-model:value="categoryFilter"
            allow-clear
            class="filter-select"
            :options="categories"
            placeholder="全部分类"
          />
          <Select
            v-model:value="homeFilter"
            allow-clear
            class="filter-select"
            :options="homeOptions"
            placeholder="课堂和首页"
          />
          <Button type="primary" @click="create">新建视频</Button>
        </div>
      </Card>

      <Spin :spinning="loading">
        <div v-if="visible.length" class="video-grid">
          <article v-for="row in visible" :key="row.rowKey" class="video-card">
            <div class="cover" :class="`tone-${row.category || 'GENERAL'}`">
              <img
                v-if="row.coverUrl && !failedCovers.includes(row.id)"
                :alt="row.title"
                :src="row.coverUrl"
                @error="markCoverFailed(row.id)"
              />
              <div v-else class="cover-fallback">
                <i></i>
                <span>{{ labelOf(categories, row.category) }}</span>
              </div>
              <Tag class="status-tag" :color="statusColor(row.status)">
                {{ row.statusName || row.status }}
              </Tag>
              <em v-if="clock(row.durationSec)">{{
                clock(row.durationSec)
              }}</em>
            </div>
            <div class="card-body">
              <div class="tags">
                <Tag>{{ labelOf(categories, row.category) }}</Tag>
                <span>{{
                  row.homeShow ? '首页也会展示' : '只在健康课堂'
                }}</span>
              </div>
              <h3>{{ row.title }}</h3>
              <p>{{ row.summary || '还没有摘要' }}</p>
              <small>{{ row.speaker || '未填讲师' }}</small>
            </div>
            <div class="card-actions">
              <Button size="small" type="link" @click="edit(row)">编辑</Button>
              <Button
                v-if="row.status === 'PUBLISHED'"
                :loading="actingId === row.id"
                size="small"
                type="link"
                @click="changeStatus(row, 'OFFLINE')"
              >
                下线
              </Button>
              <Button
                v-else
                :loading="actingId === row.id"
                size="small"
                type="link"
                @click="changeStatus(row, 'PUBLISHED')"
              >
                发布
              </Button>
            </div>
          </article>
        </div>
        <Card v-else>
          <Empty :description="emptyText">
            <Button v-if="!rows.length" type="primary" @click="create">
              新建视频
            </Button>
          </Empty>
        </Card>
      </Spin>
    </div>

    <Modal
      v-model:open="open"
      :body-style="{ maxHeight: '74vh', overflow: 'auto' }"
      centered
      :confirm-loading="saving || coverUploading || videoUploading"
      ok-text="保存"
      width="1040px"
      @ok="save"
    >
      <template #title>
        <div class="modal-title">
          <b>{{ form.id ? '编辑科普视频' : '新建科普视频' }}</b>
          <span>发布后进入健康课堂，首页同时只放一条</span>
        </div>
      </template>
      <Form class="composer-form" layout="vertical">
        <div class="composer">
          <section class="composer-media">
            <div class="block-label">封面</div>
            <button
              class="cover-stage"
              :class="{ 'is-empty': !form.coverUrl || coverBroken }"
              type="button"
              @click="coverInput?.click()"
            >
              <img
                v-if="form.coverUrl && !coverBroken"
                alt=""
                :src="form.coverUrl"
                @error="coverBroken = true"
              />
              <span v-else class="stage-empty">
                <i></i>
                <b>{{ coverUploading ? '封面上传中' : '上传封面' }}</b>
                <small>建议 16:9</small>
              </span>
              <em v-if="form.coverUrl && !coverBroken">更换封面</em>
            </button>
            <p class="field-note">JPG、PNG 或 WebP，不超过 5MB</p>

            <div class="block-label">视频</div>
            <div class="video-stage" :class="{ 'is-empty': !form.mediaUrl }">
              <video v-if="form.mediaUrl" controls :src="form.mediaUrl"></video>
              <button
                v-else
                class="stage-empty video-empty"
                type="button"
                @click="videoInput?.click()"
              >
                <i></i>
                <b>{{ videoUploading ? '视频上传中' : '上传视频' }}</b>
                <small>MP4 或 WebM，不超过 200MB</small>
              </button>
              <div class="video-bar">
                <Button
                  :loading="videoUploading"
                  type="primary"
                  @click="videoInput?.click()"
                >
                  {{ form.mediaUrl ? '重新上传' : '选择视频' }}
                </Button>
                <span
                  class="duration-pill"
                  :class="{ ready: form.durationSec !== null }"
                >
                  {{
                    form.durationSec === null
                      ? '时长待读取'
                      : clock(form.durationSec)
                  }}
                </span>
              </div>
            </div>
          </section>

          <section class="composer-fields">
            <div class="block-label">内容信息</div>
            <FormItem label="标题" required>
              <Input
                v-model:value="form.title"
                placeholder="例如 读懂食品包装"
              />
            </FormItem>
            <div class="pair">
              <FormItem label="讲师">
                <Input
                  v-model:value="form.speaker"
                  placeholder="讲师姓名，可空"
                />
              </FormItem>
              <FormItem label="分类">
                <Select v-model:value="form.category" :options="categories" />
              </FormItem>
            </div>
            <FormItem label="摘要">
              <Input.TextArea
                v-model:value="form.summary"
                :maxlength="500"
                placeholder="列表和首页上看到的一句话"
                :rows="3"
                show-count
              />
            </FormItem>
            <FormItem label="发布状态">
              <Radio.Group v-model:value="form.status" button-style="solid">
                <Radio.Button value="DRAFT">草稿</Radio.Button>
                <Radio.Button value="PUBLISHED">发布</Radio.Button>
                <Radio.Button value="OFFLINE">下线</Radio.Button>
              </Radio.Group>
            </FormItem>
            <div class="home-card" :class="{ on: form.homeShow }">
              <div class="home-switch">
                <Switch v-model:checked="form.homeShow" />
                <b>首页展示</b>
              </div>
              <p>{{ homeHint }}</p>
            </div>
          </section>
        </div>

        <div class="editor-block">
          <div class="block-label">
            正文
            <span>显示在视频下方，可以插图</span>
          </div>
          <VbenTiptap
            v-if="open"
            :key="editorTick"
            v-model="form.content"
            :image-upload="imageUpload"
            :min-height="220"
            placeholder="写给观看的人看的说明"
          />
        </div>
      </Form>
      <input
        ref="coverInput"
        accept="image/jpeg,image/png,image/webp"
        class="file-input"
        type="file"
        @change="onCover"
      />
      <input
        ref="videoInput"
        accept="video/mp4,video/webm"
        class="file-input"
        type="file"
        @change="onVideo"
      />
    </Modal>
  </Page>
</template>

<style scoped>
.video-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.metric {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
  min-height: 112px;
  padding: 18px 20px;
  overflow: hidden;
  font: inherit;
  text-align: left;
  cursor: pointer;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 14px;
  isolation: isolate;
}

.metric::before,
.metric::after {
  position: absolute;
  pointer-events: none;
  content: '';
}

.metric::before {
  inset: 0;
  z-index: -1;
}

.metric::after {
  top: -36px;
  right: -28px;
  z-index: -1;
  width: 120px;
  height: 120px;
  border-radius: 50%;
}

.metric.all::before {
  background: linear-gradient(
    145deg,
    hsl(var(--foreground) / 10%),
    hsl(var(--card)) 58%
  );
}

.metric.all::after {
  background: radial-gradient(
    circle,
    hsl(var(--foreground) / 14%),
    transparent 68%
  );
}

.metric.sale::before {
  background: linear-gradient(
    145deg,
    hsl(var(--primary) / 28%),
    hsl(var(--card)) 58%
  );
}

.metric.sale::after {
  background: radial-gradient(
    circle,
    hsl(var(--primary) / 42%),
    transparent 68%
  );
}

.metric.warn::before {
  background: linear-gradient(
    145deg,
    hsl(var(--warning) / 26%),
    hsl(var(--card)) 58%
  );
}

.metric.warn::after {
  background: radial-gradient(
    circle,
    hsl(var(--warning) / 40%),
    transparent 68%
  );
}

.metric.reject::before {
  background: linear-gradient(
    145deg,
    hsl(var(--destructive) / 22%),
    hsl(var(--card)) 58%
  );
}

.metric.reject::after {
  background: radial-gradient(
    circle,
    hsl(var(--destructive) / 36%),
    transparent 68%
  );
}

.metric b {
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
  color: hsl(var(--foreground));
  letter-spacing: -0.03em;
}

.metric span {
  font-size: 13px;
  font-weight: 650;
  color: hsl(var(--foreground));
}

.metric small {
  max-width: 16em;
  font-size: 12px;
  line-height: 1.45;
  color: hsl(var(--muted-foreground));
}

.metric.all.on {
  border-color: hsl(var(--foreground) / 28%);
  box-shadow: 0 0 0 3px hsl(var(--foreground) / 8%);
}

.metric.sale.on {
  border-color: hsl(var(--primary) / 70%);
  box-shadow: 0 0 0 3px hsl(var(--primary) / 16%);
}

.metric.sale b {
  color: hsl(var(--primary));
}

.metric.warn.on {
  border-color: hsl(var(--warning) / 70%);
  box-shadow: 0 0 0 3px hsl(var(--warning) / 16%);
}

.metric.warn b {
  color: hsl(var(--warning));
}

.metric.reject.on {
  border-color: hsl(var(--destructive) / 65%);
  box-shadow: 0 0 0 3px hsl(var(--destructive) / 16%);
}

.metric.reject b {
  color: hsl(var(--destructive));
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.filter-search {
  width: 280px;
}

.filter-select {
  width: 160px;
}

.filters > :last-child {
  margin-left: auto;
}

.video-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.video-card {
  overflow: hidden;
  background: #fff;
  border: 1px solid #e7eef8;
  border-radius: 16px;
}

.cover {
  position: relative;
  aspect-ratio: 16 / 9;
  background: #e8eef8;
}

.cover img,
.cover-stage img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-fallback {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #fff;
}

.cover-fallback i {
  width: 0;
  height: 0;
  border-top: 9px solid transparent;
  border-bottom: 9px solid transparent;
  border-left: 14px solid #fff;
}

.cover em {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 2px 7px;
  font-size: 12px;
  font-style: normal;
  color: #fff;
  background: rgb(12 18 32 / 72%);
  border-radius: 6px;
}

.status-tag {
  position: absolute;
  top: 10px;
  left: 10px;
  margin: 0;
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 14px 12px;
}

.tags {
  display: flex;
  gap: 8px;
  align-items: center;
}

.tags span {
  font-size: 12px;
  color: #7d8ba0;
}

.card-body h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.45;
  color: #1c2b45;
}

.card-body p {
  min-height: 40px;
  margin: 0;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.55;
  color: #66758c;
}

.card-body small {
  color: #8b98ab;
}

.card-actions {
  display: flex;
  justify-content: space-between;
  padding: 4px 8px;
  border-top: 1px solid #f0f3f8;
}

.modal-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.modal-title b {
  font-size: 16px;
  line-height: 1.3;
  color: #1c2b45;
}

.modal-title span {
  font-size: 12px;
  font-weight: 400;
  color: #7d8ba0;
}

.composer-form :deep(.ant-form-item) {
  margin-bottom: 14px;
}

.composer-form :deep(.ant-form-item-label > label) {
  color: #31425d;
}

.composer {
  display: grid;
  grid-template-columns: 360px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.composer-media,
.composer-fields,
.editor-block {
  padding: 16px;
  background: #fbfcfe;
  border: 1px solid #e7eef8;
  border-radius: 18px;
}

.block-label {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2d46;
}

.block-label span {
  font-size: 12px;
  font-weight: 400;
  color: #8b98ab;
}

.cover-stage,
.video-stage {
  width: 100%;
  overflow: hidden;
  border-radius: 16px;
}

.cover-stage {
  position: relative;
  display: block;
  height: auto;
  aspect-ratio: 16 / 9;
  padding: 0;
  cursor: pointer;
  border: 0;
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 35%);
}

.cover-stage.is-empty {
  background: linear-gradient(180deg, #f8fbff, #eef3fb);
  box-shadow: inset 0 0 0 1px #d5e1f4;
}

.cover-stage em {
  position: absolute;
  right: 12px;
  bottom: 12px;
  padding: 4px 10px;
  font-size: 12px;
  font-style: normal;
  color: #fff;
  background: rgb(15 23 42 / 62%);
  border-radius: 999px;
}

.stage-empty {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #5d6d86;
}

.stage-empty i {
  width: 36px;
  height: 36px;
  background:
    linear-gradient(#7d93b8, #7d93b8) center / 16px 2px no-repeat,
    linear-gradient(#7d93b8, #7d93b8) center / 2px 16px no-repeat;
  border: 1px dashed #b7c6de;
  border-radius: 12px;
}

.stage-empty b {
  font-size: 14px;
  font-weight: 600;
  color: #31425d;
}

.stage-empty small,
.field-note {
  font-size: 12px;
  color: #8b98ab;
}

.field-note {
  margin: 8px 2px 16px;
}

.video-stage {
  background: #fff;
  border: 1px solid #e6ebf5;
}

.video-stage.is-empty {
  background: linear-gradient(180deg, #f8fbff, #eef3fb);
}

.video-stage video,
.video-empty {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  margin: 0;
  background: #101828;
}

.video-empty {
  padding: 0;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.video-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: #fff;
  border-top: 1px solid #eef2f8;
}

.duration-pill {
  padding: 4px 10px;
  font-size: 12px;
  color: #7d8ba0;
  background: #f3f6fb;
  border-radius: 999px;
}

.duration-pill.ready {
  color: #2457c5;
  background: #eaf0ff;
}

.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 12px;
}

.home-card {
  padding: 14px;
  background: #fff;
  border: 1px solid #e6ebf5;
  border-radius: 14px;
}

.home-card.on {
  background: #f4f7ff;
  border-color: #c5d6ff;
  box-shadow: inset 3px 0 #3b6cff;
}

.home-switch {
  display: flex;
  gap: 10px;
  align-items: center;
}

.home-switch b {
  color: #1f2d46;
}

.home-card p {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #66758c;
}

.editor-block {
  margin-top: 16px;
}

.file-input {
  display: none;
}

.tone-PRESSURE {
  background: linear-gradient(145deg, #ff8d72, #e15a49);
}

.tone-DIET {
  background: linear-gradient(145deg, #6dcb8e, #2f9d68);
}

.tone-SLEEP {
  background: linear-gradient(145deg, #8b96ff, #5c4de0);
}

.tone-MALL {
  background: linear-gradient(145deg, #67b0ff, #3b74ef);
}

.tone-GENERAL {
  background: linear-gradient(145deg, #63cbc4, #2f909b);
}

@media (max-width: 720px) {
  .metrics {
    grid-template-columns: 1fr 1fr;
  }

  .filter-search,
  .filter-select {
    width: 100%;
  }

  .composer,
  .pair {
    grid-template-columns: 1fr;
  }
}
</style>
