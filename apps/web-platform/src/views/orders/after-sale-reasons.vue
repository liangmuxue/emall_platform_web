<script lang="ts" setup>
import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, Input, message, Spin, Switch } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Reason = {
  enabled: boolean;
  id: number;
  text: string;
};

const rows = ref<Reason[]>([]);
const loading = ref(false);
const saving = ref(false);

onMounted(() => {
  void load();
});

async function load() {
  loading.value = true;
  try {
    rows.value = await requestClient.get<Reason[]>('/after-sale-reasons');
  } finally {
    loading.value = false;
  }
}

function addReason() {
  if (rows.value.length >= 20) {
    message.warning('申请原因最多 20 条');
    return;
  }
  rows.value = [...rows.value, { enabled: true, id: 0, text: '' }];
}

function removeReason(index: number) {
  if (rows.value.length <= 1) {
    message.warning('至少保留 1 条申请原因');
    return;
  }
  rows.value = rows.value.filter((_, itemIndex) => itemIndex !== index);
}

function moveReason(index: number, step: number) {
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

function toggle(index: number, enabled: boolean) {
  const current = rows.value[index];
  if (!current) return;
  rows.value[index] = { ...current, enabled };
}

async function save() {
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
    rows.value = await requestClient.put<Reason[]>('/after-sale-reasons', {
      reasons: prepared,
    });
    message.success('已保存');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Page title="售后原因">
    <Spin :spinning="loading">
      <Card>
        <div class="hint">
          顾客申请已发货售后时，从这些原因里单选一条。停用后小程序不再显示。
        </div>
        <div
          v-for="(row, index) in rows"
          :key="row.id || `new-${index}`"
          class="reason-row"
        >
          <Input
            v-model:value="row.text"
            :disabled="saving"
            :maxlength="40"
            placeholder="申请原因"
          />
          <div class="reason-actions">
            <Button
              :disabled="index === 0 || saving"
              @click="moveReason(index, -1)"
            >
              上移
            </Button>
            <Button
              :disabled="index === rows.length - 1 || saving"
              @click="moveReason(index, 1)"
            >
              下移
            </Button>
            <Switch
              :checked="row.enabled"
              :disabled="saving"
              checked-children="启用"
              un-checked-children="停用"
              @change="(checked) => toggle(index, Boolean(checked))"
            />
            <Button
              danger
              :disabled="rows.length <= 1 || saving"
              @click="removeReason(index)"
            >
              删除
            </Button>
          </div>
        </div>
        <div class="reason-foot">
          <Button :disabled="saving" @click="addReason">新增原因</Button>
          <Button type="primary" :loading="saving" @click="save">保存</Button>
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
