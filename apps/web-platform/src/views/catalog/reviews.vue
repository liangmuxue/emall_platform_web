<script lang="ts" setup>
import type { TableColumnsType } from 'ant-design-vue';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, message, Table, Tag } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Review = {
  content: string;
  createdAt: string;
  id: number;
  memberName: string;
  orderNo: string;
  productName: string;
  scores?: string;
  status: string;
  statusName: string;
};

const rows = ref<Review[]>([]);
const loading = ref(false);
const columns: TableColumnsType<Review> = [
  { title: '订单', dataIndex: 'orderNo', width: 180 },
  { title: '商品', dataIndex: 'productName' },
  { title: '会员', dataIndex: 'memberName', width: 120 },
  { title: '评价', dataIndex: 'content' },
  { title: '评分', key: 'scores', width: 220 },
  { title: '状态', key: 'status', width: 100 },
  { title: '操作', key: 'action', width: 120 },
];

function scoreLine(row: Review) {
  return row.scores || '—';
}

async function load() {
  loading.value = true;
  try {
    rows.value = await requestClient.get<Review[]>('/reviews');
  } finally {
    loading.value = false;
  }
}

async function hide(row: Review) {
  await requestClient.post(`/reviews/${row.id}/hide`);
  message.success('已屏蔽');
  await load();
}

onMounted(load);
</script>

<template>
  <Page
    description="屏蔽后评价不再展示。这笔订单如果发过评价积分，会一并扣回。"
    title="评价处理"
  >
    <Card>
      <Table
        :columns="columns"
        :data-source="rows"
        :loading="loading"
        :pagination="false"
        row-key="id"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'scores'">
            {{ scoreLine(record as Review) }}
          </template>
          <template v-else-if="column.key === 'status'">
            <Tag :color="record.status === 'HIDDEN' ? 'default' : 'success'">
              {{ record.statusName }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'action'">
            <Button
              v-if="record.status !== 'HIDDEN'"
              size="small"
              @click="hide(record as Review)"
            >
              屏蔽
            </Button>
          </template>
        </template>
      </Table>
    </Card>
  </Page>
</template>
