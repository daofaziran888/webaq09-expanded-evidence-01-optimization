<template>
  <section class="page">
    <header class="page-head">
      <h2>现场交接</h2>
      <button class="btn" type="button" @click="refresh">重新读取交接</button>
    </header>
    <form class="filter-bar" @submit.prevent="search">
      <label class="filter-item">登记编号<input v-model.trim="register" required /></label>
      <button class="btn" type="submit">查找登记</button>
    </form>
    <form v-if="matches.length" @submit.prevent="issue">
      <fieldset>
        <legend>{{ searchedRegister }} 可交接的登记</legend>
        <div v-for="item in matches" :key="handoffItemKey(item)">
          <label>
            <input v-model="selection" type="checkbox" :value="handoffItemKey(item)" />
            {{ moduleName(item.module) }} · {{ item.label }} · {{ item.status }}
          </label>
        </div>
      </fieldset>
      <div class="filter-bar">
        <label class="filter-item">交班人<input v-model.trim="sender" required /></label>
        <label class="filter-item">接班人<input v-model.trim="receiver" required /></label>
        <button class="btn primary" type="submit">发起交接</button>
      </div>
    </form>
    <p v-else-if="searchedRegister">没有找到 {{ searchedRegister }} 的登记。</p>
    <h3>交接记录</h3>
    <p v-if="!handoffs.length">暂无交接。</p>
    <ul v-else>
      <li v-for="item in handoffs" :key="item.id">
        <button class="btn" type="button" @click="open(item)">{{ item.register }} · {{ item.receiver }} · {{ item.signedAt ? '已签收' : '待核对' }}</button>
      </li>
    </ul>
    <section v-if="active" aria-label="交接详情">
      <h3>{{ active.register }} 交接详情</h3>
      <p>{{ active.sender }} 交给 {{ active.receiver }}</p>
      <article v-for="item in active.items" :key="handoffItemKey(item)">
        <h4>{{ moduleName(item.module) }} · {{ item.label }}</h4>
        <p>{{ handoffRow(item)?.status ?? '当前台账没有此条登记' }}</p>
        <form v-if="!active.signedAt" class="filter-bar" @submit.prevent="keepNote(item)">
          <label class="filter-item">核对结果
            <select v-model="drafts[handoffItemKey(item)].decision">
              <option>已核对</option>
              <option>需补查</option>
            </select>
          </label>
          <label class="filter-item">核对说明<input v-model="drafts[handoffItemKey(item)].note" /></label>
          <button class="btn" type="submit">保存本条核对</button>
        </form>
        <template v-else>
          <p>{{ drafts[handoffItemKey(item)].decision }} {{ drafts[handoffItemKey(item)].note }}</p>
          <template v-if="drafts[handoffItemKey(item)].decision === '需补查'">
            <RouterLink v-if="logged[handoffItemKey(item)]" to="/field_log">查看已登记的补查日志</RouterLink>
            <form v-else class="filter-bar" @submit.prevent="recordFollowup(item)">
              <label class="filter-item">复查日期<input v-model="followups[handoffItemKey(item)].date" type="date" required /></label>
              <label class="filter-item">复查结果<input v-model="followups[handoffItemKey(item)].outcome" required /></label>
              <button class="btn" type="submit">登记补查日志</button>
            </form>
          </template>
        </template>
      </article>
      <button v-if="!active.signedAt" class="btn primary" type="button" @click="sign">签收交接</button>
      <button v-else class="btn" type="button" @click="downloadHandoff(active)">下载签收单</button>
    </section>
    <p v-if="message" class="error-text" role="status">{{ message }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { MODULE_BY_KEY } from '@/data/modules'
import {
  downloadHandoff, fieldFollowupFor, findHandoffItems, handoffItemKey, handoffRow, issueHandoff, listHandoffs,
  recordFieldFollowup, saveHandlingNote, signHandoff,
} from '@/data/field-handoff'
import type { FieldHandoff, HandoffItem, HandlingNote } from '@/data/field-handoff'

const register = ref('')
const searchedRegister = ref('')
const sender = ref('')
const receiver = ref('')
const matches = ref<ReturnType<typeof findHandoffItems>>([])
const selection = ref<string[]>([])
const handoffs = ref(listHandoffs())
const active = ref<FieldHandoff>()
const drafts = ref<Record<string, Pick<HandlingNote, 'decision' | 'note'>>>({})
const followups = ref<Record<string, { date: string; outcome: string }>>({})
const logged = ref<Record<string, boolean>>({})
const message = ref('')

function moduleName(module: string) {
  return MODULE_BY_KEY.get(module)?.name ?? module
}

function refresh() {
  handoffs.value = listHandoffs()
  if (active.value) {
    const current = handoffs.value.find(item => item.id === active.value?.id)
    if (current) open(current)
  }
}

function search() {
  searchedRegister.value = register.value
  matches.value = findHandoffItems(register.value)
  selection.value = []
  message.value = ''
}

function open(handoff: FieldHandoff) {
  drafts.value = Object.fromEntries(handoff.items.map(item => {
    const key = handoffItemKey(item)
    const note = handoff.notes.find(value => handoffItemKey(value) === key)
    return [key, { decision: note?.decision ?? '已核对', note: note?.note ?? '' }]
  }))
  followups.value = Object.fromEntries(handoff.items.map(item => [handoffItemKey(item), { date: '', outcome: '' }]))
  logged.value = Object.fromEntries(handoff.notes.filter(note => handoff.signedAt && note.decision === '需补查').map(note => {
    const key = handoffItemKey(note)
    return [key, Boolean(fieldFollowupFor(handoff.id, key))]
  }))
  active.value = handoff
  message.value = ''
}

function issue() {
  try {
    const handoff = issueHandoff(searchedRegister.value, sender.value, receiver.value, selection.value)
    refresh()
    open(handoff)
  } catch (error) {
    message.value = String((error as Error).message)
  }
}

function keepNote(item: HandoffItem) {
  if (!active.value) return
  const key = handoffItemKey(item)
  const data = drafts.value[key]
  try {
    active.value = saveHandlingNote(active.value.id, key, data.decision, data.note)
    message.value = '已保存本条核对。'
  } catch (error) {
    message.value = String((error as Error).message)
  }
}

function sign() {
  if (!active.value) return
  try {
    const handoff = signHandoff(active.value.id)
    refresh()
    open(handoff)
  } catch (error) {
    message.value = String((error as Error).message)
  }
}
async function recordFollowup(item: HandoffItem) {
  if (!active.value) return
  const key = handoffItemKey(item)
  const draft = followups.value[key]
  try {
    const result = await recordFieldFollowup(active.value.id, key, draft.date, draft.outcome)
    message.value = result.message
    logged.value[key] = Boolean(fieldFollowupFor(active.value.id, key))
  } catch (error) {
    message.value = String((error as Error).message)
  }
}
</script>
