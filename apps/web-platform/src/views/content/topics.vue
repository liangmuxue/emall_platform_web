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

type Topic = {
  content: string;
  coverUrl: string;
  homeShow: boolean;
  id: number;
  productIds: number[];
  rowKey: string;
  status: string;
  statusName: string;
  summary: string;
  title: string;
  type: string;
};

type Product = {
  id: number;
  productName: string;
  salesStatus: string;
  statusName: string;
};

const rows = ref<Topic[]>([]);
const products = ref<Product[]>([]);
const loading = ref(false);
const saving = ref(false);
const open = ref(false);
const actingId = ref(0);
const homeOptions = [
  { label: '首页也会展示', value: 'HOME' },
  { label: '不在首页', value: 'OFF' },
];

const keyword = ref('');
const homeFilter = ref<string>();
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
  homeShow: false,
  id: 0,
  productIds: [] as number[],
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
    if (homeFilter.value === 'HOME' && !item.homeShow) {
      return false;
    }
    if (homeFilter.value === 'OFF' && item.homeShow) {
      return false;
    }
    if (!query) {
      return true;
    }
    return [item.title, item.summary].join(' ').toLowerCase().includes(query);
  });
});

const emptyText = computed(() =>
  rows.value.length > 0 ? '没有符合条件的专题' : '还没有专题',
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
  return '首页同时只放一条专题。打开后，其他专题会自动关掉。';
});

const productOptions = computed(() => {
  const options = products.value.map((item) => ({
    label:
      item.salesStatus === 'ON_SALE'
        ? item.productName
        : `${item.productName}（${item.statusName || '未上架'}）`,
    value: item.id,
  }));
  const known = new Set(options.map((item) => item.value));
  for (const id of form.productIds) {
    if (!known.has(id)) {
      options.push({ label: `商品 ${id}`, value: id });
    }
  }
  return options;
});

function statusColor(status: string) {
  if (status === 'PUBLISHED') {
    return 'success';
  }
  if (status === 'DRAFT') {
    return 'warning';
  }
  return 'default';
}

function productText(ids: number[]) {
  const count = ids?.length || 0;
  return count ? `${count} 件商品` : '还没有商品';
}

function resetForm() {
  form.id = 0;
  form.title = '';
  form.summary = '';
  form.content = '';
  form.coverUrl = '';
  form.homeShow = false;
  form.productIds = [];
  form.status = 'PUBLISHED';
  coverBroken.value = false;
}

async function load() {
  loading.value = true;
  try {
    const all = await requestClient.get<Topic[]>('/contents');
    rows.value = all.filter((item) => item.type === 'TOPIC');
    failedCovers.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadProducts() {
  try {
    products.value = await requestClient.get<Product[]>('/products');
  } catch {
    products.value = [];
  }
}

function create() {
  resetForm();
  editorTick.value += 1;
  open.value = true;
}

function edit(row: Topic) {
  form.id = row.id;
  form.title = row.title || '';
  form.summary = row.summary || '';
  form.content = row.content || '';
  form.coverUrl = row.coverUrl || '';
  form.homeShow = Boolean(row.homeShow);
  form.productIds = Array.isArray(row.productIds) ? [...row.productIds] : [];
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
    homeShow: form.homeShow,
    productIds: form.productIds,
    status: form.status,
    summary: form.summary,
    title: form.title.trim(),
    type: 'TOPIC',
  };
  saving.value = true;
  try {
    await (form.id
      ? requestClient.put(`/contents/TOPIC/${form.id}`, body)
      : requestClient.post('/contents', body));
    message.success('已保存');
    open.value = false;
    await load();
  } finally {
    saving.value = false;
  }
}

async function changeStatus(row: Topic, status: 'OFFLINE' | 'PUBLISHED') {
  actingId.value = row.id;
  try {
    await requestClient.post(`/contents/TOPIC/${row.id}/status`, { status });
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
  void loadProducts();
});
</script>

<template>
  <Page
    description="专题用来带一组商品。首页同时只展示一条，和科普视频互不影响。"
    title="专题"
  >
    <div class="topic-page">
      <div class="metrics">
        <button
          class="metric all"
          :class="{ on: statusFilter === 'ALL' }"
          type="button"
          @click="statusFilter = 'ALL'"
        >
          <span>全部</span>
          <b>{{ counts.all }}</b>
          <small>全部选购专题</small>
        </button>
        <button
          class="metric sale"
          :class="{ on: statusFilter === 'PUBLISHED' }"
          type="button"
          @click="statusFilter = 'PUBLISHED'"
        >
          <span>已发布</span>
          <b>{{ counts.published }}</b>
          <small>顾客可以打开这个专题</small>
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
          <small>专题不再展示</small>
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
            v-model:value="homeFilter"
            allow-clear
            class="filter-select"
            :options="homeOptions"
            placeholder="首页展示"
          />
          <Button type="primary" @click="create">新建专题</Button>
        </div>
      </Card>

      <Spin :spinning="loading">
        <div v-if="visible.length" class="topic-grid">
          <article v-for="row in visible" :key="row.rowKey" class="topic-card">
            <div class="cover">
              <img
                v-if="row.coverUrl && !failedCovers.includes(row.id)"
                :alt="row.title"
                :src="row.coverUrl"
                @error="markCoverFailed(row.id)"
              />
              <div v-else class="cover-fallback">专题</div>
              <Tag class="status-tag" :color="statusColor(row.status)">
                {{ row.statusName || row.status }}
              </Tag>
            </div>
            <div class="card-body">
              <span class="goods">
                {{ productText(row.productIds) }}
                · {{ row.homeShow ? '首页也会展示' : '不在首页' }}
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
              新建专题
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
          <b>{{ form.id ? '编辑专题' : '新建专题' }}</b>
          <span>封面、一组商品和一段说明</span>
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
          </section>

          <section class="composer-fields">
            <div class="block-label">专题信息</div>
            <FormItem label="标题" required>
              <Input v-model:value="form.title" placeholder="例如 早餐搭配" />
            </FormItem>
            <FormItem label="摘要">
              <Input.TextArea
                v-model:value="form.summary"
                :maxlength="500"
                placeholder="专题卡片上的一句话"
                :rows="3"
                show-count
              />
            </FormItem>
            <FormItem label="专题商品">
              <Select
                v-model:value="form.productIds"
                allow-clear
                mode="multiple"
                option-filter-prop="label"
                :options="productOptions"
                placeholder="选择要放进专题的商品"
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
            <span>显示在专题商品上面</span>
          </div>
          <VbenTiptap
            v-if="open"
            :key="editorTick"
            v-model="form.content"
            :image-upload="imageUpload"
            :min-height="220"
            placeholder="写一段专题说明"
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
.topic-page {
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

.home-card {
  padding: 14px;
  background: #fff;
  border: 1px solid #e6ebf5;
  border-radius: 14px;
}

.home-card.on {
  background: #f3f8ef;
  border-color: #c9dfc0;
}

.home-switch {
  display: flex;
  gap: 10px;
  align-items: center;
}

.home-switch b {
  color: #1c2b45;
}

.home-card p {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: #66758c;
}

.filters > :last-child {
  margin-left: auto;
}

.topic-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.topic-card {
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

.goods {
  font-size: 12px;
  font-weight: 700;
  color: #3d6a3c;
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
