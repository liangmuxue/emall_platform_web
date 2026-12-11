<script lang="ts" setup>
import type { TableColumnsType } from 'ant-design-vue';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import {
  Button,
  Card,
  Image,
  Input,
  message,
  Modal,
  Table,
  Tag,
} from 'ant-design-vue';

import { requestClient } from '#/api/request';

type PendingReply = {
  content: string;
  createdAt: string;
  id: number;
  memberName: string;
};

type Review = {
  content: string;
  createdAt: string;
  id: number;
  images?: string[];
  memberName: string;
  orderNo: string;
  pendingReplies?: PendingReply[];
  productName: string;
  reply?: string;
  scores?: string;
  status: string;
  statusName: string;
};

const rows = ref<Review[]>([]);
const loading = ref(false);
const open = ref(false);
const replyOpen = ref(false);
const deciding = ref(false);
const current = ref<Review>();
const reply = ref('');
const columns: TableColumnsType<Review> = [
  { title: '订单', dataIndex: 'orderNo', width: 180 },
  { title: '商品', dataIndex: 'productName' },
  { title: '会员', dataIndex: 'memberName', width: 120 },
  { title: '评价', dataIndex: 'content' },
  { title: '评分', key: 'scores', width: 220 },
  { title: '状态', key: 'status', width: 100 },
  { title: '时间', dataIndex: 'createdAt', width: 160 },
  { title: '操作', key: 'action', width: 120 },
];

function scoreLine(row: Review) {
  return row.scores || '—';
}

function statusColor(status: string) {
  if (status === 'PENDING') return 'processing';
  if (status === 'VISIBLE') return 'success';
  if (status === 'REJECTED') return 'error';
  return 'default';
}

function openAudit(row: Review) {
  current.value = row;
  reply.value = row.reply || '';
  open.value = true;
}

function openReplyAudit(row: Review) {
  current.value = row;
  reply.value = '';
  replyOpen.value = true;
}

async function load() {
  loading.value = true;
  try {
    rows.value = await requestClient.get<Review[]>('/reviews');
  } finally {
    loading.value = false;
  }
}

async function decide(pass: boolean) {
  if (!current.value || deciding.value) return;
  deciding.value = true;
  try {
    const action = pass ? 'approve' : 'reject';
    await requestClient.post(`/reviews/${current.value.id}/${action}`, {
      reply: reply.value.trim(),
    });
    message.success(pass ? '已通过' : '已驳回');
    open.value = false;
    await load();
  } finally {
    deciding.value = false;
  }
}

async function decideReply(id: number, pass: boolean) {
  if (deciding.value) return;
  deciding.value = true;
  try {
    const action = pass ? 'approve' : 'reject';
    await requestClient.post(`/review-replies/${id}/${action}`, {
      reply: reply.value.trim(),
    });
    message.success(pass ? '已通过' : '已驳回');
    reply.value = '';
    const reviewId = current.value?.id;
    await load();
    const next = rows.value.find((item) => item.id === reviewId);
    if (!next?.pendingReplies?.length) {
      replyOpen.value = false;
      return;
    }
    current.value = next;
  } finally {
    deciding.value = false;
  }
}

onMounted(load);
</script>

<template>
  <Page
    description="评论和回复都要审核，通过后才会公开。商家只在审核时回复。"
    title="用户评价"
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
            <Tag :color="statusColor((record as Review).status)">
              {{ record.statusName }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'action'">
            <Button
              v-if="(record as Review).status === 'PENDING'"
              size="small"
              type="primary"
              @click="openAudit(record as Review)"
            >
              审核
            </Button>
            <Button
              v-else-if="(record as Review).pendingReplies?.length"
              size="small"
              type="primary"
              @click="openReplyAudit(record as Review)"
            >
              审核回复
            </Button>
          </template>
        </template>
      </Table>
    </Card>
    <Modal
      :confirm-loading="deciding"
      :footer="null"
      :open="open"
      title="审核评价"
      width="680px"
      @cancel="open = false"
    >
      <template v-if="current">
        <div class="audit-line">
          {{ current.memberName }} · {{ current.productName }}
        </div>
        <div class="audit-line">{{ scoreLine(current) }}</div>
        <div class="audit-content">
          {{ current.content || '顾客没有写评论' }}
        </div>
        <Image.PreviewGroup v-if="current.images && current.images.length">
          <Image
            v-for="url in current.images"
            :key="url"
            :src="url"
            :width="88"
          />
        </Image.PreviewGroup>
        <div v-else class="audit-empty">顾客没有上传图片</div>
        <div class="audit-label">回复评论</div>
        <Input.TextArea
          v-model:value="reply"
          :maxlength="500"
          :rows="4"
          placeholder="回复顾客，选填。通过或驳回时一并保存。"
          show-count
        />
        <div class="audit-actions">
          <Button :loading="deciding" danger @click="decide(false)">
            驳回
          </Button>
          <Button :loading="deciding" type="primary" @click="decide(true)">
            通过
          </Button>
        </div>
      </template>
    </Modal>
    <Modal
      :confirm-loading="deciding"
      :footer="null"
      :open="replyOpen"
      title="审核回复"
      width="680px"
      @cancel="replyOpen = false"
    >
      <template v-if="current">
        <div class="audit-line">
          {{ current.memberName }} · {{ current.productName }}
        </div>
        <div class="audit-content">
          {{ current.content || '顾客没有写评论' }}
        </div>
        <div
          v-for="item in current.pendingReplies"
          :key="item.id"
          class="audit-pending"
        >
          <div>{{ item.memberName }}：{{ item.content }}</div>
          <div class="audit-actions">
            <Button
              :loading="deciding"
              danger
              size="small"
              @click="decideReply(item.id, false)"
            >
              驳回
            </Button>
            <Button
              :loading="deciding"
              size="small"
              type="primary"
              @click="decideReply(item.id, true)"
            >
              通过
            </Button>
          </div>
        </div>
        <div class="audit-label">回复评论</div>
        <Input.TextArea
          v-model:value="reply"
          :maxlength="500"
          :rows="4"
          placeholder="回复顾客，选填。通过或驳回时一并保存。"
          show-count
        />
      </template>
    </Modal>
  </Page>
</template>

<style scoped>
.audit-line {
  margin-bottom: 8px;
  color: #667085;
}

.audit-content {
  margin: 12px 0;
  line-height: 1.6;
  color: #1c1c1c;
  white-space: pre-wrap;
}

.audit-empty {
  margin-bottom: 16px;
  color: #98a2b3;
}

.audit-pending {
  padding: 12px;
  margin-top: 12px;
  line-height: 1.6;
  color: #1c1c1c;
  white-space: pre-wrap;
  background: #f8fafc;
  border-radius: 8px;
}

.audit-label {
  margin: 16px 0 8px;
  font-weight: 600;
}

.audit-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
