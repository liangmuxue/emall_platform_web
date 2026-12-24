<script lang="ts" setup>
import type { TableColumnsType } from 'ant-design-vue';

import { computed, onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Input, message, Modal, Table, Tag } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Line = { amount: string; name: string; quantity: number; spec: string };

type CaseRow = {
  amount: string;
  arbitrationReason?: string;
  buyer: string;
  createdAt: string;
  id: number;
  items?: Line[];
  mobile: string;
  no: string;
  orderNo: string;
  orderStatusName?: string;
  payableAmount?: string;
  reasonName: string;
  reasonText?: string;
  reply?: string;
  status: string;
  statusName: string;
  trackingNo?: string;
  type: string;
  typeName: string;
};

const rows = ref<CaseRow[]>([]);
const filter = ref('PENDING_MERCHANT');
const loading = ref(false);
const acting = ref(false);
const open = ref(false);
const detail = ref<CaseRow | null>(null);
const reply = ref('');

const columns: TableColumnsType<CaseRow> = [
  { title: '售后单', dataIndex: 'no', key: 'no', width: 210 },
  { title: '订单', dataIndex: 'orderNo', key: 'orderNo', width: 200 },
  { title: '顾客', key: 'buyer', width: 160 },
  { title: '类型', dataIndex: 'typeName', key: 'type', width: 110 },
  { title: '金额', key: 'amount', width: 100 },
  { title: '状态', key: 'status', width: 120 },
  { title: '申请时间', dataIndex: 'createdAt', key: 'time', width: 150 },
  { title: '操作', key: 'action', width: 90 },
];

const filters = [
  { key: 'PENDING_MERCHANT', label: '待处理' },
  { key: 'WAIT_RETURN', label: '待寄回' },
  { key: 'REJECTED', label: '已拒绝' },
  { key: 'REFUNDING', label: '退款中' },
  { key: 'REFUNDED', label: '已退款' },
  { key: 'ALL', label: '全部' },
];

const shown = computed(() =>
  filter.value === 'ALL'
    ? rows.value
    : rows.value.filter((item) => item.status === filter.value),
);

const color: Record<string, string> = {
  ARBITRATING: 'orange',
  CLOSED: 'default',
  PENDING_MERCHANT: 'blue',
  REFUNDED: 'green',
  REFUNDING: 'orange',
  REJECTED: 'red',
  WAIT_RETURN: 'gold',
};

async function load() {
  loading.value = true;
  try {
    rows.value = await requestClient.get<CaseRow[]>('/after-sales');
  } finally {
    loading.value = false;
  }
}

async function show(row: CaseRow) {
  open.value = true;
  reply.value = '';
  detail.value = await requestClient.get<CaseRow>(`/after-sales/${row.id}`);
}

async function refreshRefund() {
  if (!detail.value || acting.value) return;
  acting.value = true;
  try {
    detail.value = await requestClient.post<CaseRow>(
      `/after-sales/${detail.value.id}/refresh`,
    );
    message.success(
      detail.value.status === 'REFUNDED' ? '已退款' : '退款还在处理',
    );
    await load();
  } finally {
    acting.value = false;
  }
}

async function settle(restoreStock: boolean) {
  if (!detail.value || acting.value) return;
  acting.value = true;
  try {
    detail.value = await requestClient.post<CaseRow>(
      `/after-sales/${detail.value.id}/receive`,
      { restoreStock },
    );
    let tip = '已退款，库存没有加回';
    if (detail.value.type === 'EXCHANGE' || detail.value.type === 'REPAIR') {
      tip = '已确认收回';
    } else if (restoreStock) {
      tip = '已确认收回，正在退款';
    }
    message.success(tip);
    reply.value = '';
    await load();
  } finally {
    acting.value = false;
  }
}

async function act(path: 'agree' | 'reject') {
  if (!detail.value || acting.value) return;
  if (path === 'reject' && !reply.value.trim()) {
    message.warning('请填写拒绝原因');
    return;
  }
  acting.value = true;
  try {
    detail.value = await requestClient.post<CaseRow>(
      `/after-sales/${detail.value.id}/${path}`,
      { reply: reply.value.trim() },
    );
    let tip = '已处理';
    if (path === 'reject') tip = '已拒绝';
    else if (detail.value.status === 'REFUNDING')
      tip = '退款已提交，钱正在退回微信';
    else if (detail.value.status === 'WAIT_RETURN')
      tip = '已同意，等顾客退回商品';
    else if (detail.value.status === 'REFUNDED') tip = '已退款';
    else if (detail.value.status === 'CLOSED') tip = '已同意这单售后';
    message.success(tip);
    reply.value = '';
    await load();
  } finally {
    acting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <Page title="售后处理">
    <div class="toolbar">
      <button
        v-for="item in filters"
        :key="item.key"
        :class="{ on: filter === item.key }"
        type="button"
        @click="filter = item.key"
      >
        {{ item.label }}
      </button>
    </div>
    <Table
      :columns="columns"
      :data-source="shown"
      :loading="loading"
      :pagination="{ pageSize: 10 }"
      row-key="id"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'buyer'">
          {{ record.buyer }}
          <div class="muted">{{ record.mobile }}</div>
        </template>
        <template v-else-if="column.key === 'amount'">
          ¥{{ record.amount }}
        </template>
        <template v-else-if="column.key === 'status'">
          <Tag :color="color[record.status] || 'default'">
            {{ record.statusName }}
          </Tag>
        </template>
        <template v-else-if="column.key === 'action'">
          <Button size="small" type="link" @click="show(record as CaseRow)">
            处理
          </Button>
        </template>
      </template>
    </Table>

    <Modal :footer="null" :open="open" width="760px" @cancel="open = false">
      <template #title>
        <div class="dialog-title">
          <span class="avatar">{{ (detail?.buyer || '售').slice(0, 1) }}</span>
          <div>
            <div class="who-name">{{ detail?.no || '售后详情' }}</div>
            <div class="who-sub">
              {{ detail?.typeName || '正在读取' }}
              <template v-if="detail"> · {{ detail.statusName }}</template>
            </div>
          </div>
        </div>
      </template>
      <p v-if="!detail" class="muted">正在读取售后单…</p>
      <template v-else>
        <div class="amount">
          <div>
            <span>申请金额</span>
            <b>¥{{ detail.amount }}</b>
          </div>
          <Tag :color="color[detail.status] || 'default'">
            {{ detail.statusName }}
          </Tag>
        </div>

        <div class="facts">
          <div>
            <span>顾客</span>
            <b>{{ detail.buyer }}</b>
            <small>{{ detail.mobile || '未留手机号' }}</small>
          </div>
          <div>
            <span>订单</span>
            <b>{{ detail.orderNo }}</b>
            <small>{{ detail.orderStatusName || '订单状态未知' }}</small>
          </div>
          <div>
            <span>申请时间</span>
            <b>{{ detail.createdAt || '—' }}</b>
            <small>{{ detail.typeName }}</small>
          </div>
          <div>
            <span>退货物流</span>
            <b>{{ detail.trackingNo || '可不填' }}</b>
            <small>商家确认收回即可退款</small>
          </div>
        </div>

        <section class="block">
          <div class="block-title">申请商品</div>
          <p v-if="!detail.items?.length" class="muted">没有商品明细</p>
          <div v-else class="lines">
            <div v-for="(item, index) in detail.items" :key="index">
              <div>
                <b>{{ item.name }}</b>
                <small>{{ item.spec || '默认规格' }} × {{ item.quantity }}</small>
              </div>
              <b>¥{{ item.amount }}</b>
            </div>
          </div>
        </section>

        <section class="block">
          <div class="block-title">申请说明</div>
          <div class="notes">
            <div>
              <span>申请原因</span>
              <p>
                {{ detail.reasonName
                }}{{ detail.reasonText ? `，${detail.reasonText}` : '' }}
              </p>
            </div>
            <div>
              <span>已回复</span>
              <p>{{ detail.reply || '还没有回复顾客' }}</p>
            </div>
          </div>
        </section>

        <section
          v-if="
            detail.status === 'PENDING_MERCHANT' ||
            detail.status === 'WAIT_RETURN'
          "
          class="block decide"
        >
          <div class="block-title">处理这单</div>
          <p v-if="detail.type === 'RETURN_REFUND'" class="hint">
            确认货已经收回再退款，库存会加回去。如果商量好只退钱、货不退回，选仅退款，库存不加。
          </p>
          <p v-else-if="detail.type === 'REFUND_ONLY'" class="hint">
            这是未发货退款。同意后直接退款，库存加回去。
          </p>
          <p
            v-else-if="detail.type === 'EXCHANGE' || detail.type === 'REPAIR'"
            class="hint"
          >
            同意后等顾客把货退回。确认收回后这单售后结束，不会退款。
          </p>
          <p
            v-else-if="
              detail.type === 'RESHIP' || detail.type === 'PRICE_PROTECT'
            "
            class="hint"
          >
            同意后这单售后结束，不会自动退款。补寄或退差价请按约定处理。
          </p>
          <Input.TextArea
            v-model:value="reply"
            :maxlength="200"
            :rows="3"
            placeholder="写给顾客的回复。拒绝时必须填写原因"
            show-count
          />
          <div class="actions">
            <Button danger :loading="acting" @click="act('reject')">
              拒绝
            </Button>
            <Button
              v-if="
                detail.status === 'PENDING_MERCHANT' &&
                (detail.type === 'REFUND_ONLY' ||
                  detail.type === 'EXCHANGE' ||
                  detail.type === 'REPAIR' ||
                  detail.type === 'RESHIP' ||
                  detail.type === 'PRICE_PROTECT')
              "
              :loading="acting"
              type="primary"
              @click="act('agree')"
            >
              {{ detail.type === 'REFUND_ONLY' ? '同意并退款' : '同意申请' }}
            </Button>
            <Button
              v-if="detail.type === 'RETURN_REFUND'"
              :loading="acting"
              @click="settle(false)"
            >
              仅退款，不回库存
            </Button>
            <Button
              v-if="detail.type === 'RETURN_REFUND'"
              :loading="acting"
              type="primary"
              @click="settle(true)"
            >
              确认收回并退款
            </Button>
            <Button
              v-if="
                detail.status === 'WAIT_RETURN' &&
                (detail.type === 'EXCHANGE' || detail.type === 'REPAIR')
              "
              :loading="acting"
              type="primary"
              @click="settle(true)"
            >
              确认收回
            </Button>
          </div>
        </section>
        <section v-if="detail.status === 'REFUNDING'" class="block decide">
          <div class="block-title">退款处理中</div>
          <p class="hint">
            钱正在退回顾客微信。到账后点刷新，订单会变成已退款。
          </p>
          <div class="actions">
            <Button :loading="acting" type="primary" @click="refreshRefund">
              刷新退款状态
            </Button>
          </div>
        </section>
      </template>
    </Modal>
  </Page>
</template>

<style scoped>
.toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.toolbar button {
  height: 32px;
  padding: 0 14px;
  color: inherit;
  cursor: pointer;
  background: transparent;
  border: 1px solid color-mix(in srgb, currentcolor 18%, transparent);
  border-radius: 999px;
}

.toolbar button.on {
  color: #1677ff;
  background: color-mix(in srgb, #1677ff 16%, transparent);
  border-color: #1677ff;
}

.muted {
  font-size: 12px;
  color: #8c8c8c;
}

.dialog-title {
  display: flex;
  gap: 12px;
  align-items: center;
}

.avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  font-weight: 650;
  color: #1677ff;
  background: color-mix(in srgb, #1677ff 16%, transparent);
  border-radius: 10px;
}

.who-name {
  font-weight: 650;
}

.who-sub {
  margin-top: 2px;
  font-size: 12px;
  font-weight: 400;
  color: #8c8c8c;
}

.amount {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  margin-bottom: 14px;
  background: linear-gradient(
    145deg,
    hsl(var(--warning) / 24%),
    hsl(var(--card)) 62%
  );
  border: 1px solid hsl(var(--border));
  border-radius: 12px;
}

.amount span {
  display: block;
  font-size: 12px;
  color: #8c8c8c;
}

.amount b {
  display: block;
  margin-top: 2px;
  font-size: 28px;
  font-weight: 700;
  line-height: 1.1;
  color: #cf1322;
  letter-spacing: -0.03em;
}

.facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 14px;
}

.facts > div {
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, currentcolor 12%, transparent);
  border-radius: 12px;
}

.facts span,
.notes span,
.block-title {
  display: block;
  font-size: 12px;
  color: #8c8c8c;
}

.facts b,
.lines b {
  display: block;
  margin-top: 4px;
  font-weight: 650;
}

.facts small,
.lines small {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: #8c8c8c;
}

.block {
  margin-bottom: 14px;
}

.block-title {
  margin-bottom: 8px;
  font-weight: 650;
  color: inherit;
}

.lines {
  overflow: hidden;
  border: 1px solid color-mix(in srgb, currentcolor 12%, transparent);
  border-radius: 12px;
}

.lines > div {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
}

.lines > div + div {
  border-top: 1px solid color-mix(in srgb, currentcolor 10%, transparent);
}

.notes {
  display: grid;
  gap: 10px;
}

.notes > div {
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, currentcolor 12%, transparent);
  border-radius: 12px;
}

.notes p {
  margin: 6px 0 0;
  line-height: 1.6;
}

.hint {
  margin: 0 0 10px;
  font-size: 12px;
  color: #d48806;
}

.actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
