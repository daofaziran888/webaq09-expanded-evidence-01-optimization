<template>
  <section class="page">
    <header class="page-head"><h2>钻孔图幅核查</h2></header>
    <form class="filter-bar" @submit.prevent="issue">
      <label class="filter-item">已确认钻孔
        <select v-model="drillId" @change="mapId = undefined" required>
          <option :value="undefined">请选择钻孔</option>
          <option v-for="drill in drills" :key="drill.id" :value="drill.id">{{ drill.钻孔编号 }} · {{ drill.登记编号 }}</option>
        </select>
      </label>
      <label v-if="maps.length" class="filter-item">核查图幅
        <select v-model="mapId" required>
          <option :value="undefined">请选择图幅</option>
          <option v-for="map in maps" :key="map.id" :value="map.id">{{ map.图幅编号 }} · {{ map.覆盖区域 }} · {{ map.比例尺 }}</option>
        </select>
      </label>
      <RouterLink v-else-if="drillId !== undefined" to="/map_sheet">核对同号图幅</RouterLink>
      <button v-if="maps.length" class="btn primary" type="submit">派发现场核查</button>
    </form>
    <label v-if="checks.length" class="filter-item">核查单
      <select v-model="activeId" @change="open">
        <option value="">请选择已派发核查单</option>
        <option v-for="check in checks" :key="check.id" :value="check.id">{{ check.drillNumber }} · {{ check.mapNumber }}</option>
      </select>
    </label>
    <section v-if="active" aria-label="核查依据">
      <p>{{ active.drillNumber }} · {{ active.mapNumber }} · {{ active.scale }} · {{ active.region }} · {{ active.mapVersion }}</p>
      <RouterLink v-if="logged" to="/field_log">查看已登记的核查日志</RouterLink>
      <form v-else class="filter-bar" @submit.prevent="record">
        <label class="filter-item">核查日期<input v-model="date" type="date" required /></label>
        <label class="filter-item">核查员<input v-model="reviewer" required /></label>
        <label class="filter-item">现场结论<input v-model="result" required /></label>
        <button class="btn" type="submit">登记核查日志</button>
      </form>
    </section>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { confirmedDrills, drillMapCheckLog, drillMapChecks, mapsForDrill, openDrillMapCheck, recordDrillMapCheck } from '@/data/drill-map-checks'

const drills = confirmedDrills()
const checks = ref(drillMapChecks())
const drillId = ref<number>()
const mapId = ref<number>()
const activeId = ref('')
const date = ref('')
const reviewer = ref('')
const result = ref('')
const logged = ref(false)
const message = ref('')
const maps = computed(() => drillId.value === undefined ? [] : mapsForDrill(drillId.value))
const active = computed(() => checks.value.find(check => check.id === activeId.value))

function open() {
  date.value = ''
  reviewer.value = ''
  result.value = ''
  message.value = ''
  logged.value = Boolean(drillMapCheckLog(activeId.value))
}

async function issue() {
  if (drillId.value === undefined || mapId.value === undefined) return
  try {
    const created = await openDrillMapCheck(drillId.value, mapId.value)
    checks.value = drillMapChecks()
    activeId.value = created.id
    open()
    message.value = '核查单已派发。'
  } catch (error) {
    message.value = (error as Error).message
  }
}

async function record() {
  if (!active.value) return
  try {
    const saved = await recordDrillMapCheck(active.value.id, date.value, reviewer.value, result.value)
    logged.value = Boolean(drillMapCheckLog(active.value.id))
    message.value = saved.message
  } catch (error) {
    message.value = (error as Error).message
  }
}
</script>
