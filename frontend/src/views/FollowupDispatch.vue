<template>
  <section class="page">
    <header class="page-head"><h2>补查派单</h2></header>
    <p v-if="!logs.length">暂无已确认的补查日志。</p>
    <form v-else class="filter-bar" @submit.prevent="issue">
      <label class="filter-item">派单依据
        <select v-model="logId" required>
          <option :value="undefined">请选择已确认的补查日志</option>
          <option v-for="log in logs" :key="log.id" :value="log.id">
            {{ log.登记编号 }} · {{ log.日志日期 }} · 日志 {{ log.id }}
          </option>
        </select>
      </label>
      <p v-if="source">{{ source.工作内容 }}</p>
      <label class="filter-item">接单组<input v-model="team" required /></label>
      <label class="filter-item">复查范围<input v-model="scope" required /></label>
      <button class="btn primary" type="submit">签发补查派单</button>
    </form>
    <p v-if="message" role="status">{{ message }}</p>
    <h3>已签发派单</h3>
    <ul v-if="dispatches.length">
      <li v-for="dispatch in dispatches" :key="dispatch.handoff">
        <p>{{ dispatch.team }} · {{ dispatch.scope }}</p>
        <p>{{ dispatch.source }}</p>
        <button class="btn" type="button" @click="download(dispatch)">下载派单</button>
      </li>
    </ul>
    <p v-else>暂无已签发的派单。</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { dispatchableFollowups, issueFollowupDispatch, listFollowupDispatches } from '@/data/field-handoff'
import type { FollowupDispatch } from '@/data/field-handoff'

const logs = dispatchableFollowups()
const logId = ref<number>()
const team = ref('')
const scope = ref('')
const message = ref('')
const dispatches = ref(listFollowupDispatches())
const source = computed(() => logs.find(log => log.id === logId.value))

async function issue() {
  if (logId.value === undefined) return
  try {
    await issueFollowupDispatch(logId.value, team.value, scope.value)
    dispatches.value = listFollowupDispatches()
    message.value = '已签发补查派单。'
  } catch (error) {
    message.value = (error as Error).message
  }
}

function download(dispatch: FollowupDispatch) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(dispatch, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `followup-dispatch-${dispatch.logId}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
</script>
