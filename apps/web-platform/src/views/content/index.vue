<script lang="ts" setup>
import type { TableColumnsType } from 'ant-design-vue';

import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { Page } from '@vben/common-ui';

import { Button, Card, Input, message, Select, Table } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Kind = 'LIVE' | 'NOTICE' | 'POINTS_ACTIVITY' | 'TOPIC' | 'VIDEO';

type Article = {
  category: string;
  categoryName: string;
  endAt: string;
  id: number;
  noticeKind: string;
  placement: string;
  placementName: string;
  productIds: number[];
  products: string;
  rowKey: string;
  startAt: string;
  status: string;
  statusName: string;
  statusText: string;
  summary: string;
  title: string;
  type: string;
  typeName: string;
};

type ContentBody = {
  category?: string;
  content?: string;
  coverUrl?: string;
  durationSec?: number;
  endAt?: string;
  mediaUrl?: string;
  noticeKind?: string;
  placement?: string;
  productIds?: number[];
  speaker?: string;
  startAt?: string;
  summary?: string;
  title: string;
  type: Kind;
};

const categories = [
  { label: '三高管理', value: 'PRESSURE' },
  { label: '营养饮食', value: 'DIET' },
  { label: '睡眠养护', value: 'SLEEP' },
  { label: '商城介绍', value: 'MALL' },
  { label: '健康科普', value: 'GENERAL' },
];

const placements = [
  { label: '只进课堂', value: 'CLASSROOM' },
  { label: '首页和直播间', value: 'PROMO' },
  { label: '两边都出现', value: 'BOTH' },
];

const noticeKinds = [
  { label: '公告', value: 'ANNOUNCEMENT' },
  { label: '资讯', value: 'NEWS' },
  { label: '帮助', value: 'HELP' },
  { label: '积分活动', value: 'POINTS' },
];

const route = useRoute();
const kind = computed<Kind>(() => {
  if (route.path.includes('/lives')) {
    return 'LIVE';
  }
  if (route.path.includes('/topics')) {
    return 'TOPIC';
  }
  if (route.path.includes('/points')) {
    return 'POINTS_ACTIVITY';
  }
  return 'VIDEO';
});
const pageTitle = computed(() => {
  if (kind.value === 'LIVE') {
    return '直播';
  }
  if (kind.value === 'TOPIC') {
    return '专题';
  }
  if (kind.value === 'POINTS_ACTIVITY') {
    return '通知公告';
  }
  return '科普视频';
});
const pageDescription = computed(() => {
  if (kind.value === 'LIVE') {
    return '填写封面、播放地址和起止时间。直播不挂商品。';
  }
  if (kind.value === 'TOPIC') {
    return '填写封面，并用商品编号带出专题商品。';
  }
  if (kind.value === 'POINTS_ACTIVITY') {
    return '公告、资讯、帮助和积分活动都写在这里，用类型区分。';
  }
  return '填写封面、播放地址、讲师和展示位置。';
});

const rows = ref<Article[]>([]);
const saving = ref(false);
const noticeFilter = ref<string>();
const form = reactive({
  category: 'GENERAL',
  content: '',
  coverUrl: '',
  durationSec: '',
  endAt: '',
  mediaUrl: '',
  noticeKind: 'ANNOUNCEMENT',
  placement: 'BOTH',
  productIds: '',
  speaker: '',
  startAt: '',
  summary: '',
  title: '',
});

const shown = computed(() => {
  if (kind.value !== 'POINTS_ACTIVITY' || !noticeFilter.value) {
    return rows.value;
  }
  return rows.value.filter((row) => noticeKindOf(row) === noticeFilter.value);
});

const columns = computed<TableColumnsType<Article>>(() => {
  const status = { title: '状态', dataIndex: 'statusText', width: 110 };
  if (kind.value === 'LIVE') {
    return [
      { title: '标题', dataIndex: 'title' },
      { title: '摘要', dataIndex: 'summary' },
      { title: '开始时间', dataIndex: 'startAt', width: 180 },
      { title: '结束时间', dataIndex: 'endAt', width: 180 },
      status,
    ];
  }
  if (kind.value === 'TOPIC') {
    return [
      { title: '标题', dataIndex: 'title' },
      { title: '摘要', dataIndex: 'summary' },
      { title: '商品编号', dataIndex: 'products' },
      status,
    ];
  }
  if (kind.value === 'VIDEO') {
    return [
      { title: '标题', dataIndex: 'title' },
      { title: '摘要', dataIndex: 'summary' },
      { title: '分类', dataIndex: 'categoryName', width: 120 },
      { title: '展示位置', dataIndex: 'placementName', width: 140 },
      status,
    ];
  }
  return [
    { title: '类型', dataIndex: 'typeName', width: 110 },
    { title: '标题', dataIndex: 'title' },
    { title: '摘要', dataIndex: 'summary' },
    status,
  ];
});

function labelOf(options: { label: string; value: string }[], value: string) {
  return options.find((item) => item.value === value)?.label || '';
}

function resetForm() {
  form.title = '';
  form.summary = '';
  form.content = '';
  form.coverUrl = '';
  form.mediaUrl = '';
  form.durationSec = '';
  form.speaker = '';
  form.category = 'GENERAL';
  form.placement = 'BOTH';
  form.startAt = '';
  form.endAt = '';
  form.productIds = '';
  form.noticeKind = 'ANNOUNCEMENT';
}

function noticeKindOf(row: Article) {
  if (row.noticeKind) {
    return row.noticeKind;
  }
  return row.type === 'POINTS_ACTIVITY' ? 'POINTS' : '';
}

function isNotice(row: Article) {
  return row.type === 'NOTICE' || row.type === 'POINTS_ACTIVITY';
}

async function load() {
  const all = await requestClient.get<Article[]>('/contents');
  rows.value = all
    .filter((row) =>
      kind.value === 'POINTS_ACTIVITY'
        ? isNotice(row)
        : row.type === kind.value,
    )
    .map((row) => ({
      ...row,
      categoryName: labelOf(categories, row.category),
      placementName: labelOf(placements, row.placement),
      products: Array.isArray(row.productIds) ? row.productIds.join('、') : '',
      statusText: row.statusName || row.status,
    }));
}

async function publish() {
  if (!form.title.trim()) {
    message.warning('请填写标题');
    return;
  }
  const body: ContentBody = {
    content: form.content,
    coverUrl: form.coverUrl,
    summary: form.summary,
    title: form.title.trim(),
    type: kind.value,
  };
  if (kind.value === 'VIDEO') {
    if (form.durationSec.trim()) {
      const duration = Number(form.durationSec);
      if (!Number.isInteger(duration) || duration < 0) {
        message.warning('时长请填写秒数');
        return;
      }
      body.durationSec = duration;
    }
    body.mediaUrl = form.mediaUrl;
    body.speaker = form.speaker;
    body.category = form.category;
    body.placement = form.placement;
  }
  if (kind.value === 'LIVE') {
    body.mediaUrl = form.mediaUrl;
    body.startAt = form.startAt;
    body.endAt = form.endAt;
  }
  if (kind.value === 'TOPIC') {
    const ids = form.productIds
      .split(/[,，\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (ids.some((item) => !/^\d+$/.test(item))) {
      message.warning('商品编号请用逗号分开');
      return;
    }
    body.productIds = ids.map(Number);
  }
  if (kind.value === 'POINTS_ACTIVITY') {
    body.type = 'NOTICE';
    body.noticeKind = form.noticeKind;
  }
  saving.value = true;
  try {
    await requestClient.post('/contents', body);
    message.success('已发布');
    resetForm();
    await load();
  } finally {
    saving.value = false;
  }
}

watch(kind, () => {
  resetForm();
  void load();
});

onMounted(() => {
  void load();
});
</script>

<template>
  <Page :description="pageDescription" :title="pageTitle">
    <Card>
      <div class="mb-4 grid grid-cols-2 gap-3">
        <Input v-model:value="form.title" placeholder="标题" />
        <Input v-model:value="form.summary" placeholder="摘要" />
        <Input v-model:value="form.coverUrl" placeholder="封面地址" />
        <Input
          v-if="kind === 'VIDEO' || kind === 'LIVE'"
          v-model:value="form.mediaUrl"
          placeholder="播放地址"
        />
        <Input
          v-if="kind === 'VIDEO'"
          v-model:value="form.durationSec"
          placeholder="时长，单位秒"
        />
        <Input
          v-if="kind === 'VIDEO'"
          v-model:value="form.speaker"
          placeholder="讲师"
        />
        <Select
          v-if="kind === 'VIDEO'"
          v-model:value="form.category"
          :options="categories"
        />
        <Select
          v-if="kind === 'VIDEO'"
          v-model:value="form.placement"
          :options="placements"
        />
        <Input
          v-if="kind === 'LIVE'"
          v-model:value="form.startAt"
          placeholder="开始时间，如 2026-12-04 19:30:00"
        />
        <Input
          v-if="kind === 'LIVE'"
          v-model:value="form.endAt"
          placeholder="结束时间，如 2026-12-04 20:30:00"
        />
        <Input
          v-if="kind === 'TOPIC'"
          v-model:value="form.productIds"
          placeholder="商品编号，多个用逗号分开"
        />
        <Select
          v-if="kind === 'POINTS_ACTIVITY'"
          v-model:value="form.noticeKind"
          :options="noticeKinds"
        />
        <Input v-model:value="form.content" placeholder="正文，可空" />
        <Button :loading="saving" type="primary" @click="publish">发布</Button>
      </div>
      <Select
        v-if="kind === 'POINTS_ACTIVITY'"
        v-model:value="noticeFilter"
        allow-clear
        class="mb-3 w-40"
        placeholder="全部类型"
        :options="noticeKinds"
      />
      <Table
        :columns="columns"
        :data-source="shown"
        :pagination="false"
        row-key="rowKey"
      />
    </Card>
  </Page>
</template>
