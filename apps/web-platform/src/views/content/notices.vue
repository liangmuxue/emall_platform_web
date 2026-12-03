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
  Tag,
} from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Notice = {
  content: string;
  coverUrl: string;
  id: number;
  noticeKind: string;
  rowKey: string;
  status: string;
  statusName: string;
  summary: string;
  title: string;
  type: string;
};

const kinds = [
  { label: '公告', value: 'ANNOUNCEMENT' },
  { label: '资讯', value: 'NEWS' },
  { label: '帮助', value: 'HELP' },
  { label: '积分活动', value: 'POINTS' },
];

const rows = ref<Notice[]>([]);
const loading = ref(false);
const saving = ref(false);
const open = ref(false);
const actingId = ref(0);
const keyword = ref('');
const kindFilter = ref<string>();
const statusFilter = ref('ALL');
const coverBroken = ref(false);
const failedCovers = ref<number[]>([]);
const coverInput = ref<HTMLInputElement>();
const coverUploading = ref(false);
const editorTick = ref(0);
const imageUpload = {
  accept: 'image/jpeg,image/png,image/webp',
  maxSize: 5 * 1024 * 1024,
  upload: (file: File) => uploadContentFile(file),
};

const form = reactive({
  content: '',
  coverUrl: '',
  id: 0,
  noticeKind: 'ANNOUNCEMENT',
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
    if (kindFilter.value && kindOf(item) !== kindFilter.value) {
      return false;
    }
    if (!query) {
      return true;
    }
    return [item.title, item.summary, kindName(kindOf(item))]
      .join(' ')
      .toLowerCase()
      .includes(query);
  });
});

const emptyText = computed(() =>
  rows.value.length > 0 ? '没有符合条件的通知' : '还没有通知公告',
);

function kindOf(row: Notice) {
  if (row.noticeKind) {
    return row.noticeKind;
  }
  return row.type === 'POINTS_ACTIVITY' ? 'POINTS' : 'ANNOUNCEMENT';
}

function kindName(value: string) {
  return kinds.find((item) => item.value === value)?.label || '公告';
}

function kindClass(value: string) {
  if (value === 'NEWS') {
    return 'news';
  }
  if (value === 'HELP') {
    return 'help';
  }
  if (value === 'POINTS') {
    return 'points';
  }
  return 'announce';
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

function isNotice(row: Notice) {
  return row.type === 'NOTICE' || row.type === 'POINTS_ACTIVITY';
}

function resetForm() {
  form.id = 0;
  form.title = '';
  form.summary = '';
  form.content = '';
  form.coverUrl = '';
  form.noticeKind = 'ANNOUNCEMENT';
  form.status = 'PUBLISHED';
  coverBroken.value = false;
}

async function load() {
  loading.value = true;
  try {
    const all = await requestClient.get<Notice[]>('/contents');
    rows.value = all.filter((item) => isNotice(item));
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

function edit(row: Notice) {
  form.id = row.id;
  form.title = row.title || '';
  form.summary = row.summary || '';
  form.content = row.content || '';
  form.coverUrl = row.coverUrl || '';
  form.noticeKind = kindOf(row);
  form.status = row.status || 'PUBLISHED';
  coverBroken.value = false;
  editorTick.value += 1;
  open.value = true;
}

async function uploadContentFile(file: File) {
  const result = await requestClient.upload<{ url: string }>(
    '/content-files',
    { file, kind: 'cover' },
    { timeout: 60_000 },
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

async function onCover(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !checkCover(file)) {
    return;
  }
  coverUploading.value = true;
  try {
    form.coverUrl = await uploadContentFile(file);
    coverBroken.value = false;
  } finally {
    coverUploading.value = false;
  }
}

async function save() {
  if (coverUploading.value) {
    message.warning('封面还在上传');
    throw new Error('invalid');
  }
  if (!form.title.trim()) {
    message.warning('请填写标题');
    throw new Error('invalid');
  }
  const body = {
    content: form.content,
    coverUrl: form.coverUrl,
    noticeKind: form.noticeKind,
    status: form.status,
    summary: form.summary,
    title: form.title.trim(),
    type: 'NOTICE',
  };
  saving.value = true;
  try {
    await (form.id
      ? requestClient.put(`/contents/NOTICE/${form.id}`, body)
      : requestClient.post('/contents', body));
    message.success('已保存');
    open.value = false;
    await load();
  } finally {
    saving.value = false;
  }
}

async function changeStatus(row: Notice, status: 'OFFLINE' | 'PUBLISHED') {
  actingId.value = row.id;
  try {
    await requestClient.post(`/contents/NOTICE/${row.id}/status`, { status });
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
    description="公告、资讯、帮助和积分活动都写在这里，用类型区分。"
    title="通知公告"
  >
    <div class="notice-page">
      <div class="metrics">
        <button
          class="metric all"
          :class="{ on: statusFilter === 'ALL' }"
          type="button"
          @click="statusFilter = 'ALL'"
        >
          <span>全部</span>
          <b>{{ counts.all }}</b>
          <small>全部通知公告</small>
        </button>
        <button
          class="metric sale"
          :class="{ on: statusFilter === 'PUBLISHED' }"
          type="button"
          @click="statusFilter = 'PUBLISHED'"
        >
          <span>已发布</span>
          <b>{{ counts.published }}</b>
          <small>顾客可以看到这条通知</small>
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
          <small>通知不再展示</small>
        </button>
      </div>

      <Card>
        <div class="filters">
          <Input
            v-model:value="keyword"
            allow-clear
            class="filter-search"
            placeholder="搜索标题或摘要"
          />
          <Select
            v-model:value="kindFilter"
            allow-clear
            class="filter-select"
            :options="kinds"
            placeholder="全部类型"
          />
          <Button type="primary" @click="create">新建通知</Button>
        </div>
      </Card>

      <Spin :spinning="loading">
        <div v-if="visible.length" class="notice-grid">
          <article v-for="row in visible" :key="row.rowKey" class="notice-card">
            <div class="cover">
              <img
                v-if="row.coverUrl && !failedCovers.includes(row.id)"
                :alt="row.title"
                :src="row.coverUrl"
                @error="markCoverFailed(row.id)"
              />
              <div v-else class="cover-fallback">
                {{ kindName(kindOf(row)) }}
              </div>
              <Tag class="status-tag" :color="statusColor(row.status)">
                {{ row.statusName || row.status }}
              </Tag>
            </div>
            <div class="card-body">
              <span class="kind" :class="kindClass(kindOf(row))">
                {{ kindName(kindOf(row)) }}
              </span>
              <h3>{{ row.title }}</h3>
              <p>{{ row.summary || '还没有摘要' }}</p>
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
              新建通知
            </Button>
          </Empty>
        </Card>
      </Spin>
    </div>

    <Modal
      v-model:open="open"
      :body-style="{ maxHeight: '74vh', overflow: 'auto' }"
      centered
      :confirm-loading="saving || coverUploading"
      ok-text="保存"
      width="980px"
      @ok="save"
    >
      <template #title>
        <div class="modal-title">
          <b>{{ form.id ? '编辑通知' : '新建通知' }}</b>
          <span>先选类型，再写标题和正文</span>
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
                <small>建议 16:9，可空</small>
              </span>
              <em v-if="form.coverUrl && !coverBroken">更换封面</em>
            </button>
            <p class="field-note">JPG、PNG 或 WebP，不超过 5MB</p>
          </section>

          <section class="composer-fields">
            <div class="block-label">通知信息</div>
            <FormItem label="类型" required>
              <Radio.Group v-model:value="form.noticeKind" button-style="solid">
                <Radio.Button
                  v-for="item in kinds"
                  :key="item.value"
                  :value="item.value"
                >
                  {{ item.label }}
                </Radio.Button>
              </Radio.Group>
            </FormItem>
            <FormItem label="标题" required>
              <Input
                v-model:value="form.title"
                placeholder="例如 本周积分兑换说明"
              />
            </FormItem>
            <FormItem label="摘要">
              <Input.TextArea
                v-model:value="form.summary"
                :maxlength="500"
                placeholder="列表上的一句话"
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
          </section>
        </div>

        <div class="editor-block">
          <div class="block-label">
            正文
            <span>公告、资讯、帮助和活动说明都写在这里</span>
          </div>
          <VbenTiptap
            v-if="open"
            :key="editorTick"
            v-model="form.content"
            :image-upload="imageUpload"
            :min-height="220"
            placeholder="写这条通知的正文"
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
    </Modal>
  </Page>
</template>

<style scoped>
.notice-page {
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

.metric span {
  font-size: 13px;
  color: hsl(var(--muted-foreground));
}

.metric b {
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
  color: hsl(var(--foreground));
}

.metric small {
  max-width: 16em;
  font-size: 12px;
  line-height: 1.45;
  color: hsl(var(--muted-foreground));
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

.metric.sale b {
  color: hsl(var(--primary));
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

.metric.warn b {
  color: hsl(var(--warning));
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
    hsl(var(--destructive) / 34%),
    transparent 68%
  );
}

.metric.reject b {
  color: hsl(var(--destructive));
}

.metric.all.on {
  border-color: hsl(var(--foreground) / 28%);
  box-shadow: 0 0 0 3px hsl(var(--foreground) / 8%);
}

.metric.sale.on {
  border-color: hsl(var(--primary) / 70%);
  box-shadow: 0 0 0 3px hsl(var(--primary) / 16%);
}

.metric.warn.on {
  border-color: hsl(var(--warning) / 70%);
  box-shadow: 0 0 0 3px hsl(var(--warning) / 16%);
}

.metric.reject.on {
  border-color: hsl(var(--destructive) / 65%);
  box-shadow: 0 0 0 3px hsl(var(--destructive) / 16%);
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

.notice-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.notice-card {
  overflow: hidden;
  background: #fff;
  border: 1px solid #e7eef8;
  border-radius: 16px;
}

.cover {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 16 / 9;
  background: linear-gradient(145deg, #e7f0e4, #d5e3ea);
}

.cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-fallback {
  font-size: 18px;
  font-weight: 700;
  color: #3d5c55;
  letter-spacing: 0.12em;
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

.kind {
  font-size: 12px;
  font-weight: 700;
}

.kind.announce {
  color: #004b69;
}

.kind.news {
  color: #3d6a3c;
}

.kind.help {
  color: #8a5a12;
}

.kind.points {
  color: #8b3a4a;
}

.card-body h3 {
  margin: 0;
  overflow: hidden;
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

.composer {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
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

.editor-block {
  margin-top: 16px;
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

.cover-stage {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  padding: 0;
  overflow: hidden;
  cursor: pointer;
  border: 0;
  border-radius: 16px;
}

.cover-stage.is-empty {
  background: linear-gradient(180deg, #f8fbff, #eef3fb);
  box-shadow: inset 0 0 0 1px #d5e1f4;
}

.cover-stage img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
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
  margin: 8px 2px 0;
}

.file-input {
  display: none;
}

@media (max-width: 860px) {
  .metrics,
  .composer {
    grid-template-columns: 1fr;
  }
}
</style>
