<template>
  <section class="page">
    <header class="page-head"><h2>路线照片验收</h2></header>
    <label class="filter-item">已确认路线
      <select v-model="routeId" @change="open">
        <option :value="undefined">请选择路线</option>
        <option v-for="route in routes" :key="route.id" :value="route.id">
          {{ route.登记编号 }} · {{ route.起点坐标 }} → {{ route.终点坐标 }}
        </option>
      </select>
    </label>
    <template v-if="active">
      <h3>{{ active.register }} 必拍对象</h3>
      <p v-if="!rows.length">尚未登记必拍对象。</p>
      <ul>
        <li v-for="row in rows" :key="row.requirement.id">
          {{ row.requirement.subject }} · {{ row.photoId ? `已确认照片 ${row.photoId}` : '缺少已确认照片' }}
        </li>
      </ul>
      <template v-if="!active.completedAt">
        <form class="filter-bar" @submit.prevent="add">
          <label class="filter-item">必拍对象<input v-model.trim="subject" required /></label>
          <button class="btn" type="submit">登记必拍对象</button>
        </form>
        <div class="filter-bar">
          <RouterLink to="/photo_doc">登记及确认野外照片</RouterLink>
          <button class="btn primary" type="button" @click="complete">完成照片验收</button>
        </div>
      </template>
      <template v-else>
        <p>已验收</p>
        <button class="btn" type="button" @click="downloadCoverage(active)">下载路线照片验收单</button>
      </template>
    </template>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { addRequiredPhoto, completeCoverage, confirmedRoutes, coverageFor, coverageRows, downloadCoverage } from '@/data/route-coverage'
import type { RouteCoverage } from '@/data/route-coverage'

const routes = confirmedRoutes()
const routeId = ref<number>()
const active = ref<RouteCoverage>()
const subject = ref('')
const message = ref('')
const rows = computed(() => active.value ? coverageRows(active.value) : [])

function open() {
  active.value = routeId.value === undefined ? undefined : coverageFor(routeId.value)
  subject.value = ''
  message.value = ''
}

function add() {
  if (!active.value) return
  try {
    active.value = addRequiredPhoto(active.value.routeId, subject.value)
    subject.value = ''
    message.value = ''
  } catch (error) {
    message.value = (error as Error).message
  }
}

function complete() {
  if (!active.value) return
  try {
    active.value = completeCoverage(active.value.routeId)
    message.value = ''
  } catch (error) {
    message.value = (error as Error).message
  }
}
</script>
