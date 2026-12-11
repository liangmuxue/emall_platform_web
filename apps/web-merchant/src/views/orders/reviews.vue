<script lang="ts" setup>
import type { TableColumnsType } from 'ant-design-vue';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Card, Table, Tag } from 'ant-design-vue';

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
  { title: '时间', dataIndex: 'createdAt', width: 160 },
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

onMounted(load);
</script>

<template>
  <Page description="只能查看评价，不能修改，也不能扣积分。" title="用户评价">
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
        </template>
      </Table>
    </Card>
  </Page>
</template>
