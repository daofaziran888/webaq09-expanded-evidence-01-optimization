<template>
  <section class="page">
    <header class="page-head"><h2>仪器操作登记</h2></header>
    <p v-if="!calibrations.length"><RouterLink to="/equip_calib">先确认仪器校准记录</RouterLink></p>
    <form v-else class="filter-bar" @submit.prevent="startRun">
      <label class="filter-item">仪器校准记录
        <select v-model="calibrationId" required>
          <option :value="undefined">请选择校准记录</option>
          <option v-for="item in calibrations" :key="item.id" :value="item.id">
            {{ item.仪器编号 }} · {{ item.登记编号 }} · {{ item.生效版本 }}
          </option>
        </select>
      </label>
      <label class="filter-item">仪器操作人<input v-model="operator" required /></label>
      <button class="btn primary" type="submit">登记仪器操作</button>
    </form>
    <label v-if="runs.length" class="filter-item">操作登记
      <select v-model="runId">
        <option value="">请选择操作登记</option>
        <option v-for="item in runs" :key="item.id" :value="item.id">
          {{ item.instrument }} · {{ item.calibrationNumber }} · {{ item.operator }} · {{ item.openedAt }}
        </option>
      </select>
    </label>
    <template v-if="runId">
      <p v-if="!receivedBags.length"><RouterLink to="/sample-intake">先办理实验室收样</RouterLink></p>
      <form v-else class="filter-bar" @submit.prevent="recordAnalysis">
        <label class="filter-item">已收样的样品袋
          <select v-model="bagId" required>
            <option :value="undefined">请选择样品袋</option>
            <option v-for="bag in receivedBags" :key="bag.id" :value="bag.id">{{ bag.袋号编号 }} · {{ bag.登记编号 }}</option>
          </select>
        </label>
        <label class="filter-item">分析编号<input v-model="analysisNumber" required /></label>
        <label class="filter-item">检测方法<input v-model="method" required /></label>
        <label class="filter-item">元素含量<input v-model="results" required /></label>
        <button class="btn primary" type="submit">登记分析</button>
        <RouterLink to="/geochem">查看地球化学台账</RouterLink>
      </form>
    </template>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { calibrationRecords, instrumentRuns, recordInstrumentAnalysis, startInstrumentRun } from '@/data/instrument-runs'
import { intakeBags, intakeFor } from '@/data/sample-intake'

const calibrations = calibrationRecords()
const receivedBags = intakeBags().filter(bag => intakeFor(bag.id)?.disposition === '已收样')
const runs = ref(instrumentRuns())
const calibrationId = ref<number>()
const bagId = ref<number>()
const runId = ref('')
const operator = ref('')
const analysisNumber = ref('')
const method = ref('')
const results = ref('')
const message = ref('')

function startRun() {
  if (calibrationId.value === undefined) return
  try {
    const run = startInstrumentRun(calibrationId.value, operator.value)
    runs.value = instrumentRuns()
    runId.value = run.id
    message.value = '仪器操作已登记。'
  } catch (error) {
    message.value = (error as Error).message
  }
}

function recordAnalysis() {
  if (bagId.value === undefined) return
  const result = recordInstrumentAnalysis(runId.value, bagId.value, {
    分析编号: analysisNumber.value, 检测方法: method.value, 元素含量: results.value,
  })
  message.value = result.message
  if (result.ok) analysisNumber.value = ''
}
</script>
