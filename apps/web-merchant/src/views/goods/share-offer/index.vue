<script lang="ts" setup>
import type { TableColumnsType } from 'ant-design-vue';

import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { Page } from '@vben/common-ui';

import {
  Button,
  Card,
  Input,
  InputNumber,
  message,
  Radio,
  Switch,
  Table,
} from 'ant-design-vue';

import { requestClient } from '#/api/request';

defineOptions({ name: 'GoodsShareOffer' });

type Member = {
  discountAmount?: string;
  id: number;
  mobile: string;
  nickname: string;
  orderCount?: number;
  registerCount?: number;
  salesAmount?: string;
};

type Offer = {
  enabled: boolean;
  members: Member[];
  offerType: string;
  offerValue: string;
  productName: string;
  stats: Member[];
};

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const saving = ref(false);
const searching = ref(false);
const keyword = ref('');
const productName = ref('');
const enabled = ref(false);
const offerType = ref('RATE');
const offerValue = ref<number>(8.5);
const members = ref<Member[]>([]);
const found = ref<Member[]>([]);
const stats = ref<Member[]>([]);

const spuId = computed(() => Number(route.query.id || 0));

const memberColumns: TableColumnsType = [
  { title: '昵称', dataIndex: 'nickname', key: 'nickname' },
  { title: '手机号', dataIndex: 'mobile', key: 'mobile', width: 160 },
  { title: '操作', key: 'action', width: 90 },
];

const foundColumns: TableColumnsType = [
  { title: '昵称', dataIndex: 'nickname', key: 'nickname' },
  { title: '手机号', dataIndex: 'mobile', key: 'mobile', width: 160 },
  { title: '操作', key: 'action', width: 90 },
];

const statColumns: TableColumnsType = [
  { title: '分享人', dataIndex: 'nickname', key: 'nickname' },
  { title: '手机号', dataIndex: 'mobile', key: 'mobile', width: 140 },
  {
    title: '带来注册',
    dataIndex: 'registerCount',
    key: 'registerCount',
    width: 110,
  },
  { title: '带来订单', dataIndex: 'orderCount', key: 'orderCount', width: 110 },
  {
    title: '带来销售额',
    dataIndex: 'salesAmount',
    key: 'salesAmount',
    width: 130,
  },
  {
    title: '优惠金额',
    dataIndex: 'discountAmount',
    key: 'discountAmount',
    width: 120,
  },
];

function apply(data: Offer) {
  productName.value = data.productName || '';
  enabled.value = !!data.enabled;
  offerType.value = data.offerType === 'AMOUNT' ? 'AMOUNT' : 'RATE';
  offerValue.value = Number(data.offerValue || 0);
  members.value = data.members || [];
  stats.value = data.stats || [];
}

async function load() {
  if (!spuId.value) {
    message.error('请从商品列表进入');
    return;
  }
  loading.value = true;
  try {
    apply(
      await requestClient.get<Offer>(`/products/${spuId.value}/share-offer`),
    );
  } finally {
    loading.value = false;
  }
}

async function search() {
  const text = keyword.value.trim();
  if (text.length < 2) {
    message.warning('请输入手机号或昵称');
    return;
  }
  searching.value = true;
  try {
    found.value = await requestClient.get<Member[]>(
      `/products/${spuId.value}/share-members?keyword=${encodeURIComponent(text)}`,
    );
  } finally {
    searching.value = false;
  }
}

function add(row: Member | Record<string, any>) {
  if (members.value.some((item) => item.id === row.id)) {
    message.info('已经在名单里');
    return;
  }
  members.value = [
    ...members.value,
    { id: row.id, nickname: row.nickname, mobile: row.mobile },
  ];
}

function remove(id: number) {
  members.value = members.value.filter((item) => item.id !== id);
}

async function save() {
  if (enabled.value && members.value.length === 0) {
    message.warning('请选择分享人');
    return;
  }
  saving.value = true;
  try {
    apply(
      await requestClient.put<Offer>(`/products/${spuId.value}/share-offer`, {
        enabled: enabled.value,
        offerType: offerType.value,
        offerValue: offerValue.value,
        memberIds: members.value.map((item) => item.id),
      }),
    );
    message.success('已保存');
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <Page :title="productName ? `分享优惠 · ${productName}` : '分享优惠'">
    <Card :loading="loading" class="block">
      <div class="row">
        <span>启用分享优惠</span>
        <Switch v-model:checked="enabled" />
      </div>
      <div class="row">
        <span>优惠方式</span>
        <Radio.Group v-model:value="offerType">
          <Radio value="RATE">折扣</Radio>
          <Radio value="AMOUNT">每件减免</Radio>
        </Radio.Group>
      </div>
      <div class="row">
        <span>{{ offerType === 'AMOUNT' ? '每件减多少元' : '打几折' }}</span>
        <InputNumber
          v-model:value="offerValue"
          :min="offerType === 'AMOUNT' ? 0.01 : 0.1"
          :max="offerType === 'AMOUNT' ? 99999 : 9.9"
          :precision="2"
          :step="offerType === 'AMOUNT' ? 1 : 0.1"
        />
      </div>
      <p class="hint">
        被选中的人自己买这个商品按优惠价。他们把商品分享出去后，别人点开再买也按这个优惠价。
      </p>
    </Card>

    <Card title="分享人" class="block">
      <div class="search">
        <Input
          v-model:value="keyword"
          allow-clear
          placeholder="输入手机号或昵称查找会员"
          @press-enter="search"
        />
        <Button :loading="searching" type="primary" @click="search">
查找
</Button>
      </div>
      <Table
        v-if="found.length"
        :columns="foundColumns"
        :data-source="found"
        :pagination="false"
        row-key="id"
        size="small"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'action'">
            <Button size="small" type="link" @click="add(record)">加入</Button>
          </template>
        </template>
      </Table>
      <Table
        :columns="memberColumns"
        :data-source="members"
        :pagination="false"
        row-key="id"
        size="small"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'action'">
            <Button size="small" type="link" @click="remove(record.id)">
              移除
            </Button>
          </template>
        </template>
      </Table>
    </Card>

    <Card title="带来的销售" class="block">
      <Table
        :columns="statColumns"
        :data-source="stats"
        :pagination="false"
        row-key="id"
        size="small"
      />
    </Card>

    <div class="foot">
      <Button @click="router.push('/goods/products')">返回商品</Button>
      <Button :loading="saving" type="primary" @click="save">保存</Button>
    </div>
  </Page>
</template>

<style scoped>
.block {
  margin-bottom: 16px;
}

.row {
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 16px;
}

.row > span {
  width: 120px;
  color: hsl(var(--foreground));
}

.hint {
  margin: 0;
  color: hsl(var(--muted-foreground));
}

.search {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.foot {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>
