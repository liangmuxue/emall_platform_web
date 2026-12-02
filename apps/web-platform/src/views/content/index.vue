<script lang="ts" setup>
import type { TableColumnsType } from 'ant-design-vue';

import { onMounted, reactive, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, Input, message, Select, Table } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Article = {
  id: number;
  startAt: string;
  status: string;
  summary: string;
  title: string;
  typeName: string;
};

const rows = ref<Article[]>([]);
const form = reactive({
  startAt: '',
  summary: '',
  title: '',
  type: 'VIDEO',
});
const columns: TableColumnsType<Article> = [
  { title: '类型', dataIndex: 'typeName', width: 120 },
  { title: '标题', dataIndex: 'title' },
  { title: '摘要', dataIndex: 'summary' },
  { title: '开始时间', dataIndex: 'startAt', width: 160 },
  { title: '状态', dataIndex: 'status', width: 110 },
];

async function load() {
  rows.value = await requestClient.get<Article[]>('/contents');
}

async function publish() {
  await requestClient.post('/contents', { ...form });
  message.success('已发布');
  form.title = '';
  form.summary = '';
  form.startAt = '';
  await load();
}

onMounted(load);
</script>

<template>
  <Page
    description="科普视频、直播、专题和积分活动。直播不挂商品。"
    title="内容运营"
  >
    <Card>
      <div class="mb-4 grid grid-cols-2 gap-3">
        <Select
          v-model:value="form.type"
          :options="[
            { label: '科普视频', value: 'VIDEO' },
            { label: '直播', value: 'LIVE' },
            { label: '专题', value: 'TOPIC' },
            { label: '积分活动', value: 'POINTS_ACTIVITY' },
          ]"
        />
        <Input v-model:value="form.title" placeholder="标题" />
        <Input v-model:value="form.summary" placeholder="摘要" />
        <Input
          v-model:value="form.startAt"
          placeholder="直播开始时间，如 2026-12-04 19:30:00"
        />
        <Button type="primary" @click="publish">发布</Button>
      </div>
      <Table
        :columns="columns"
        :data-source="rows"
        :pagination="false"
        row-key="id"
      />
    </Card>
  </Page>
</template>
