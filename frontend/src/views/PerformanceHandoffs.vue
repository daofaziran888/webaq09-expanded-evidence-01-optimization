<template>
  <section class="page">
    <header class="page-head"><h2>性能报告交接</h2></header>
    <a href="./desk.html">打开性能剖析看板</a>
    <label class="filter-item">性能报告文件
      <input type="file" accept="application/json,.json" @change="openReport" />
    </label>
    <form v-if="report" class="filter-bar" @submit.prevent="save">
      <p>报告生成于 {{ report.generatedAt }}，共 {{ report.recordCount }} 条登记。</p>
      <p>总加载 {{ report.totalLoadMs === null ? '尚未测完' : `${report.totalLoadMs} ms` }}，布局偏移 {{ report.layoutShift }}。</p>
      <label class="filter-item">复核人<input v-model="reviewer" required /></label>
      <label class="filter-item">核查说明<input v-model="note" :required="report.totalLoadMs === null" /></label>
      <button class="btn primary" type="submit">保存报告交接</button>
    </form>
    <p v-if="message" role="status">{{ message }}</p>
    <ul>
      <li v-for="item in handoffs" :key="item.id">
        {{ item.report.generatedAt }} · {{ item.reviewer }} · {{ item.status }} · {{ item.report.recordCount }} 条登记
        <button class="btn" type="button" @click="downloadPerformanceHandoff(item)">下载交接单</button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { downloadPerformanceHandoff, parsePerformanceReport, performanceHandoffs, recordPerformanceHandoff } from '@/data/performance-handoffs'

const handoffs = ref(performanceHandoffs())
const report = ref<ReturnType<typeof parsePerformanceReport>>()
const reviewer = ref('')
const note = ref('')
const message = ref('')

async function openReport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  report.value = undefined
  message.value = ''
  if (!file) return
  try {
    const text = await file.text()
    if (input.files?.[0] === file) report.value = parsePerformanceReport(text)
  } catch (error) {
    if (input.files?.[0] === file) message.value = (error as Error).message
  }
}

function save() {
  if (!report.value) return
  try {
    const item = recordPerformanceHandoff(report.value, reviewer.value, note.value)
    handoffs.value = performanceHandoffs()
    message.value = `报告交接已保存，当前${item.status}。`
    report.value = undefined
    note.value = ''
  } catch (error) {
    message.value = (error as Error).message
  }
}
</script>
