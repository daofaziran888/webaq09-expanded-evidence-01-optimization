<template>
  <section class="page">
    <header class="page-head"><h2>实验室收样</h2></header>
    <label class="filter-item">已确认的样品袋
      <select v-model="bagId" @change="selectBag">
        <option :value="undefined">请选择样品袋</option>
        <option v-for="bag in bags" :key="bag.id" :value="bag.id">{{ bag.袋号编号 }} · {{ bag.登记编号 }}</option>
      </select>
    </label>
    <p v-if="!bags.length">没有可收样的记录。<RouterLink to="/sample_bag">办理样品袋确认</RouterLink></p>
    <template v-if="bagId !== undefined">
      <p v-if="receipt">{{ receipt.bagNumber }} · {{ receipt.disposition }} · {{ receipt.receiver }}</p>
      <p v-if="receipt?.note">{{ receipt.note }}</p>
      <form v-if="receipt?.disposition !== '已收样'" class="filter-bar" @submit.prevent="save">
        <label class="filter-item">收样人<input v-model="receiver" required /></label>
        <label class="filter-item">封签状态
          <select v-model="intact">
            <option :value="true">完好</option>
            <option :value="false">待补验</option>
          </select>
        </label>
        <label class="filter-item">核查说明<input v-model="note" :required="!intact" /></label>
        <button class="btn primary" type="submit">保存收样结果</button>
      </form>
      <button v-if="receipt" class="btn" type="button" @click="downloadIntake(receipt)">下载收样回执</button>
      <form v-if="receipt?.disposition === '已收样'" class="filter-bar" @submit.prevent="registerSection">
        <label class="filter-item">薄片编号<input v-model="sectionNumber" required /></label>
        <label class="filter-item">制片日期<input v-model="sectionDate" type="date" required /></label>
        <button class="btn primary" type="submit">登记该样品的薄片</button>
        <RouterLink to="/thin_section">查看薄片台账</RouterLink>
      </form>
    </template>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { createEntry, listEntries } from '@/api/local-service'
import { downloadIntake, intakeBags, intakeFor, recordIntake } from '@/data/sample-intake'
import type { Intake } from '@/data/sample-intake'

const bags = intakeBags()
const bagId = ref<number>()
const receipt = ref<Intake>()
const receiver = ref('')
const intact = ref(true)
const note = ref('')
const sectionNumber = ref('')
const sectionDate = ref('')
const message = ref('')

function selectBag() {
  receipt.value = bagId.value === undefined ? undefined : intakeFor(bagId.value)
  receiver.value = ''
  intact.value = true
  note.value = ''
  sectionNumber.value = ''
  sectionDate.value = ''
  message.value = ''
}

function save() {
  if (bagId.value === undefined) return
  try {
    receipt.value = recordIntake(bagId.value, receiver.value, intact.value, note.value)
    message.value = '收样结果已保存。'
  } catch (error) {
    message.value = (error as Error).message
  }
}

function registerSection() {
  if (bagId.value === undefined) return
  const source = intakeFor(bagId.value)
  if (source?.disposition !== '已收样') {
    message.value = '封签补验完成后才能登记薄片。'
    return
  }
  const number = sectionNumber.value.trim()
  const siblings = listEntries('thin_section', { 薄片编号: number }).items
  if (siblings.some(row => row.薄片编号 === number)) {
    message.value = '已有相同编号的薄片，请核对台账。'
    return
  }
  const result = createEntry('thin_section', {
    薄片编号: number, 所属样品: source.bagNumber, 制片日期: sectionDate.value,
    登记编号: source.register, 负责人: source.receiver, 附注: `收样回执 ${source.id}`,
  })
  message.value = result.message
  if (result.ok) sectionNumber.value = ''
}
</script>
