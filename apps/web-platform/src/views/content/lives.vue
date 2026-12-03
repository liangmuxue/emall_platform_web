<script lang="ts" setup>
import { Page } from '@vben/common-ui';
</script>

<template>
  <Page title="直播">
    <div class="closed">
      <strong>暂未开放</strong>
      <p>直播这版先不开放。</p>
    </div>
  </Page>
</template>

<style scoped>
.closed {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 420px;
  text-align: center;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 16px;
}

.closed strong {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  color: hsl(var(--foreground));
}

.closed p {
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.5;
  color: hsl(var(--muted-foreground));
}
</style>
