<script lang="ts" setup>
import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, Input, message, Spin, Switch } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Section = {
  hidden: boolean;
  key: string;
  sortNo: number;
  title: string;
};

const rows = ref<Section[]>([]);
const saved = ref<Section[]>([]);
const loading = ref(false);
const saving = ref(false);
let pending: null | Section[] = null;

function snapshot(list: Section[]) {
  return list.map((item) => ({ ...item, title: item.title.trim() }));
}

function sameRows(left: Section[], right: Section[]) {
  return (
    left.length === right.length &&
    left.every((item, index) => {
      const other = right[index];
      return (
        other &&
        item.key === other.key &&
        item.hidden === other.hidden &&
        item.title.trim() === other.title.trim()
      );
    })
  );
}

async function load() {
  loading.value = true;
  try {
    rows.value = await requestClient.get<Section[]>('/home-sections');
    saved.value = snapshot(rows.value);
  } finally {
    loading.value = false;
  }
}

async function save(next: Section[]) {
  const prepared = snapshot(next);
  const invalid = prepared.find(
    (item) => !item.title || item.title.length > 40,
  );
  if (invalid) {
    message.warning('板块标题请填写 1 到 40 个字');
    await load();
    return;
  }
  if (sameRows(prepared, saved.value)) return;
  if (saving.value) {
    pending = prepared;
    return;
  }
  saving.value = true;
  try {
    rows.value = await requestClient.put<Section[]>('/home-sections', {
      sections: prepared.map((item) => ({
        hidden: item.hidden,
        key: item.key,
        title: item.title,
      })),
    });
    saved.value = snapshot(rows.value);
    message.success('首页板块已保存');
  } catch {
    await load();
  } finally {
    saving.value = false;
    if (pending) {
      const again = pending;
      pending = null;
      void save(again);
    }
  }
}

function move(index: number, step: number) {
  const target = index + step;
  if (target < 0 || target >= rows.value.length) return;
  const next = [...rows.value];
  const current = next[index];
  const swap = next[target];
  if (!current || !swap) return;
  next[index] = swap;
  next[target] = current;
  void save(next);
}

function toggle(index: number, hidden: boolean) {
  const next = rows.value.map((item, itemIndex) =>
    itemIndex === index ? { ...item, hidden } : item,
  );
  void save(next);
}

function saveTitle() {
  void save(rows.value);
}

onMounted(() => {
  void load();
});
</script>

<template>
  <Page
    description="首页第一块健康建议固定展示。下面这些板块可以改标题、调整上下顺序，也可以隐藏。"
    title="首页板块"
  >
    <Spin :spinning="loading || saving">
      <Card>
        <div class="fixed-row">
          <div>
            <b>健康建议</b>
            <small>首页第一块，固定在最上面</small>
          </div>
          <span>固定显示</span>
        </div>
        <div v-for="(row, index) in rows" :key="row.key" class="section-row">
          <div class="section-copy">
            <Input
              v-model:value="row.title"
              :disabled="saving"
              :maxlength="40"
              placeholder="板块标题"
              @blur="saveTitle"
              @press-enter="saveTitle"
            />
            <small>{{ row.hidden ? '首页不显示' : '首页显示' }}</small>
          </div>
          <div class="section-actions">
            <Button :disabled="index === 0" @click="move(index, -1)">
              上移
            </Button>
            <Button
              :disabled="index === rows.length - 1"
              @click="move(index, 1)"
            >
              下移
            </Button>
            <Switch
              :checked="!row.hidden"
              checked-children="显示"
              un-checked-children="隐藏"
              @change="(checked) => toggle(index, !checked)"
            />
          </div>
        </div>
      </Card>
    </Spin>
  </Page>
</template>

<style scoped>
.fixed-row,
.section-row {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  padding: 16px 4px;
}

.fixed-row {
  border-bottom: 1px solid #e7eef8;
}

.section-row + .section-row {
  border-top: 1px solid #eef2f6;
}

.fixed-row b {
  display: block;
  font-size: 15px;
  color: #1f2d46;
}

.fixed-row small,
.section-copy small {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #8b98ab;
}

.fixed-row span {
  font-size: 13px;
  font-weight: 600;
  color: #3d5c55;
}

.section-copy {
  flex: 1;
  min-width: 0;
}

.section-copy :deep(.ant-input) {
  max-width: 280px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2d46;
}

.section-actions {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
}
</style>
