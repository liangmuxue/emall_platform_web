<script lang="ts" setup>
import type { TableColumnsType } from 'ant-design-vue';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, message, Table } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Ticket = {
  content: string;
  createdAt: string;
  id: number;
  memberName: string;
  mobile: string;
  status: string;
  ticketNo: string;
  topic: string;
};

const rows = ref<Ticket[]>([]);
const columns: TableColumnsType<Ticket> = [
  { title: '单号', dataIndex: 'ticketNo', width: 160 },
  { title: '会员', dataIndex: 'memberName', width: 120 },
  { title: '手机', dataIndex: 'mobile', width: 140 },
  { title: '主题', dataIndex: 'topic', width: 180 },
  { title: '内容', dataIndex: 'content' },
  { title: '状态', dataIndex: 'status', width: 100 },
  { title: '操作', key: 'action', width: 100 },
];

async function load() {
  rows.value = await requestClient.get<Ticket[]>('/tickets');
}

async function close(row: Ticket) {
  await requestClient.post(`/tickets/${row.id}/close`);
  message.success('已处理');
  await load();
}

onMounted(load);
</script>

<template>
  <Page
    description="只处理会员文字咨询，不接收血压、血糖和报告。"
    title="客服工单"
  >
    <Card>
      <Table
        :columns="columns"
        :data-source="rows"
        :pagination="false"
        row-key="id"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'action'">
            <Button
              v-if="record.status !== 'DONE'"
              size="small"
              @click="close(record as Ticket)"
            >
              完成
            </Button>
          </template>
        </template>
      </Table>
    </Card>
  </Page>
</template>
