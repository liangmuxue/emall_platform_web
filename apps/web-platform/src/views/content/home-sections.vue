<script lang="ts" setup>
import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, message, Spin, Switch } from 'ant-design-vue';

import { requestClient } from '#/api/request';

type Section = {
  hidden: boolean;
  key: string;
  sortNo: number;
  title: string;
};

const rows = ref<Section[]>([]);
const loading = ref(false);
const saving = ref(false);

async function load() {
  loading.value = true;
  try {
    rows.value = await requestClient.get<Section[]>('/home-sections');
  } finally {
    loading.value = false;
  }
}

async function save(next: Section[]) {
  saving.value = true;
  try {
    rows.value = await requestClient.put<Section[]>('/home-sections', {
      sections: next.map((item) => ({ key: item.key, hidden: item.hidden })),
    });
    message.success('首页板块已保存');
  } catch {
    await load();
  } finally {
    saving.value = false;
  }
}

function move(index: number, step: number) {
  const target = index + step;
  if (target < 0 || target >= rows.value.length || saving.value) return;
  const next = [...rows.value];
  const current = next[index];
  const swap = next[target];
  if (!current || !swap) return;
  next[index] = swap;
  next[target] = current;
  void save(next);
}

function toggle(index: number, hidden: boolean) {
  if (saving.value) return;
  const next = rows.value.map((item, itemIndex) =>
    itemIndex === index ? { ...item, hidden } : item,
  );
  void save(next);
}

onMounted(() => {
  void load();
});
</script>

<template>
  <Page
    description="首页第一块健康建议固定展示。下面这些板块可以调整上下顺序，也可以隐藏。"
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
            <b>{{ row.title }}</b>
            <small>{{ row.hidden ? '首页不显示' : '首页显示' }}</small>
          </div>
          <div class="section-actions">
            <Button :disabled="index === 0 || saving" @click="move(index, -1)">
上移
</Button>
            <Button
              :disabled="index === rows.length - 1 || saving"
              @click="move(index, 1)"
            >
              下移
            </Button>
            <Switch
              :checked="!row.hidden"
              :disabled="saving"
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

.fixed-row b,
.section-copy b {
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

.section-actions {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
}
</style>
