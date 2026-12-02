<script lang="ts" setup>
import type { TableColumnsType } from 'ant-design-vue';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Card, Table } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Member = {
  birthday: string;
  id: number;
  level: string;
  memberNo: string;
  mobile: string;
  nickname: string;
  points: number;
};

type Ledger = {
  balance: number;
  bucket: string;
  createdAt: string;
  points: number;
  remark: string;
  type: string;
};

const members = ref<Member[]>([]);
const ledger = ref<Ledger[]>([]);
const loading = ref(false);
const memberColumns: TableColumnsType<Member> = [
  { title: '会员号', dataIndex: 'memberNo', width: 120 },
  { title: '昵称', dataIndex: 'nickname', width: 120 },
  { title: '手机', dataIndex: 'mobile', width: 140 },
  { title: '等级', dataIndex: 'level', width: 90 },
  { title: '生日', dataIndex: 'birthday', width: 120 },
  { title: '积分', dataIndex: 'points', width: 90 },
];
const ledgerColumns: TableColumnsType<Ledger> = [
  { title: '时间', dataIndex: 'createdAt', width: 160 },
  { title: '账本', dataIndex: 'bucket', width: 100 },
  { title: '类型', dataIndex: 'type', width: 120 },
  { title: '变动', dataIndex: 'points', width: 90 },
  { title: '余额', dataIndex: 'balance', width: 90 },
  { title: '说明', dataIndex: 'remark' },
];

async function load() {
  loading.value = true;
  try {
    members.value = await requestClient.get<Member[]>('/members');
  } finally {
    loading.value = false;
  }
}

async function open(record: Member) {
  ledger.value = await requestClient.get<Ledger[]>(
    `/members/${record.id}/points`,
  );
}

onMounted(load);
</script>

<template>
  <Page
    description="等级只影响消费积分倍数。银卡、金卡没有单独的会员价。"
    title="会员与积分"
  >
    <Card>
      <Table
        :columns="memberColumns"
        :custom-row="(record) => ({ onClick: () => open(record as Member) })"
        :data-source="members"
        :loading="loading"
        :pagination="false"
        row-key="id"
      />
    </Card>
    <Card v-if="ledger.length" class="mt-4" title="积分流水">
      <Table
        :columns="ledgerColumns"
        :data-source="ledger"
        :pagination="false"
        row-key="createdAt"
      />
    </Card>
  </Page>
</template>
