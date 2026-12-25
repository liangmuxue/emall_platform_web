<script lang="ts" setup>
import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, Input, message, Spin, Switch } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Reason = {
  applyType?: string;
  enabled: boolean;
  id: number;
  text: string;
};

const refundRows = ref<Reason[]>([]);
const exchangeRows = ref<Reason[]>([]);
const loading = ref(false);
const savingRefund = ref(false);
const savingExchange = ref(false);

onMounted(() => {
  void load();
});

function splitRows(rows: Reason[]) {
  refundRows.value = rows.filter(
    (item) => !item.applyType || item.applyType === 'RETURN_REFUND',
  );
  exchangeRows.value = rows.filter((item) => item.applyType === 'EXCHANGE');
}

async function load() {
  loading.value = true;
  try {
    splitRows(await requestClient.get<Reason[]>('/after-sale-reasons'));
  } finally {
    loading.value = false;
  }
}

function addReason(kind: 'exchange' | 'refund') {
  const rows = kind === 'exchange' ? exchangeRows : refundRows;
  if (rows.value.length >= 20) {
    message.warning('申请原因最多 20 条');
    return;
  }
  rows.value = [...rows.value, { enabled: true, id: 0, text: '' }];
}

function removeReason(kind: 'exchange' | 'refund', index: number) {
  const rows = kind === 'exchange' ? exchangeRows : refundRows;
  if (rows.value.length <= 1) {
    message.warning('至少保留 1 条申请原因');
    return;
  }
  rows.value = rows.value.filter((_, itemIndex) => itemIndex !== index);
}

function moveReason(kind: 'exchange' | 'refund', index: number, step: number) {
  const rows = kind === 'exchange' ? exchangeRows : refundRows;
  const target = index + step;
  if (target < 0 || target >= rows.value.length) return;
  const next = [...rows.value];
  const current = next[index];
  const swap = next[target];
  if (!current || !swap) return;
  next[index] = swap;
  next[target] = current;
  rows.value = next;
}

function toggle(kind: 'exchange' | 'refund', index: number, enabled: boolean) {
  const rows = kind === 'exchange' ? exchangeRows : refundRows;
  const current = rows.value[index];
  if (!current) return;
  rows.value[index] = { ...current, enabled };
}

async function save(kind: 'exchange' | 'refund') {
  const rows = kind === 'exchange' ? exchangeRows : refundRows;
  const saving = kind === 'exchange' ? savingExchange : savingRefund;
  const prepared = rows.value.map((item) => ({
    enabled: item.enabled,
    id: item.id > 0 ? item.id : null,
    text: item.text.trim(),
  }));
  const invalid = prepared.find((item) => !item.text || item.text.length > 40);
  if (invalid) {
    message.warning('申请原因请填写 1 到 40 个字');
    return;
  }
  if (!prepared.some((item) => item.enabled)) {
    message.warning('请至少启用一条申请原因');
    return;
  }
  saving.value = true;
  try {
    splitRows(
      await requestClient.put<Reason[]>('/after-sale-reasons', {
        reasons: prepared,
        type: kind === 'exchange' ? 'EXCHANGE' : 'RETURN_REFUND',
      }),
    );
    message.success('已保存');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Page title="售后原因">
    <Spin :spinning="loading">
      <Card title="退货原因">
        <div class="hint">
          顾客申请已发货退货时，从这些原因里单选一条。停用后小程序不再显示。
        </div>
        <div
          v-for="(row, index) in refundRows"
          :key="row.id || `refund-${index}`"
          class="reason-row"
        >
          <Input
            v-model:value="row.text"
            :disabled="savingRefund"
            :maxlength="40"
            placeholder="退货原因"
          />
          <div class="reason-actions">
            <Button
              :disabled="index === 0 || savingRefund"
              @click="moveReason('refund', index, -1)"
            >
              上移
            </Button>
            <Button
              :disabled="index === refundRows.length - 1 || savingRefund"
              @click="moveReason('refund', index, 1)"
            >
              下移
            </Button>
            <Switch
              :checked="row.enabled"
              :disabled="savingRefund"
              checked-children="启用"
              un-checked-children="停用"
              @change="(checked) => toggle('refund', index, Boolean(checked))"
            />
            <Button
              danger
              :disabled="refundRows.length <= 1 || savingRefund"
              @click="removeReason('refund', index)"
            >
              删除
            </Button>
          </div>
        </div>
        <div class="reason-foot">
          <Button :disabled="savingRefund" @click="addReason('refund')">
            新增原因
          </Button>
          <Button
            type="primary"
            :loading="savingRefund"
            @click="save('refund')"
          >
            保存
          </Button>
        </div>
      </Card>

      <Card class="reason-card" title="换货原因">
        <div class="hint">
          顾客申请换货时，从这些原因里单选一条。停用后小程序不再显示。
        </div>
        <div
          v-for="(row, index) in exchangeRows"
          :key="row.id || `exchange-${index}`"
          class="reason-row"
        >
          <Input
            v-model:value="row.text"
            :disabled="savingExchange"
            :maxlength="40"
            placeholder="换货原因"
          />
          <div class="reason-actions">
            <Button
              :disabled="index === 0 || savingExchange"
              @click="moveReason('exchange', index, -1)"
            >
              上移
            </Button>
            <Button
              :disabled="index === exchangeRows.length - 1 || savingExchange"
              @click="moveReason('exchange', index, 1)"
            >
              下移
            </Button>
            <Switch
              :checked="row.enabled"
              :disabled="savingExchange"
              checked-children="启用"
              un-checked-children="停用"
              @change="(checked) => toggle('exchange', index, Boolean(checked))"
            />
            <Button
              danger
              :disabled="exchangeRows.length <= 1 || savingExchange"
              @click="removeReason('exchange', index)"
            >
              删除
            </Button>
          </div>
        </div>
        <div class="reason-foot">
          <Button :disabled="savingExchange" @click="addReason('exchange')">
            新增原因
          </Button>
          <Button
            type="primary"
            :loading="savingExchange"
            @click="save('exchange')"
          >
            保存
          </Button>
        </div>
      </Card>
    </Spin>
  </Page>
</template>

<style scoped>
.hint {
  margin-bottom: 16px;
  font-size: 13px;
  line-height: 1.6;
  color: #667085;
}

.reason-card {
  margin-top: 16px;
}

.reason-row {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 0;
  border-top: 1px solid #eef2f4;
}

.reason-actions {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
}

.reason-foot {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
