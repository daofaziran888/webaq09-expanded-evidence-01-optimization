<template>
  <section class="page">
    <header class="page-head"><h2>标架测量</h2></header>
    <label v-if="logs.length" class="filter-item">测量依据
      <select v-model="selectedId" @change="message = ''">
        <option :value="undefined">请选择已确认的野外日志</option>
        <option v-for="log in logs" :key="log.id" :value="log.id">
          {{ log.登记编号 }} · {{ log.日志日期 }} · {{ log.记录人员 }}
        </option>
      </select>
    </label>
    <p v-else>暂时没有已确认的测量依据。<RouterLink to="/field_log">核对野外日志</RouterLink></p>
    <form v-if="selectedLog" class="filter-bar" @submit.prevent="record">
      <p>{{ selectedLog.工作内容 }}</p>
      <label class="filter-item">标架点位<input v-model="point" required /></label>
      <label class="filter-item">走向角度<input v-model="bearing" required /></label>
      <label class="filter-item">倾向角度<input v-model="direction" required /></label>
      <label class="filter-item">测量人<input v-model="surveyor" required /></label>
      <button class="btn primary" type="submit">登记标架测量</button>
      <RouterLink to="/strike_dip">核对产状测量台账</RouterLink>
    </form>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { measurementLogs, recordLogMeasurement } from '@/data/log-measurements'

const logs = measurementLogs()
const selectedId = ref<number>()
const selectedLog = computed(() => logs.find(log => log.id === selectedId.value))
const point = ref('')
const bearing = ref('')
const direction = ref('')
const surveyor = ref('')
const message = ref('')

async function record() {
  if (selectedId.value === undefined) return
  const result = await recordLogMeasurement(selectedId.value, point.value, bearing.value, direction.value, surveyor.value)
  message.value = result.message
  if (result.ok) point.value = ''
}
</script>
