<template>
  <section class="page">
    <header class="page-head"><h2>手绘剖面送审</h2></header>
    <form class="filter-bar" @submit.prevent="query">
      <label class="filter-item">登记编号<input v-model.trim="register" required /></label>
      <button class="btn" type="submit">查找剖面</button>
    </form>
    <form v-if="sections.length && strata.length" class="filter-bar" @submit.prevent="submit">
      <label class="filter-item">手绘剖面
        <select v-model="sectionId" required>
          <option :value="undefined">请选择手绘剖面</option>
          <option v-for="row in sections" :key="row.id" :value="row.id">
            {{ row.剖面名称 }} · {{ row.绘制时刻 }} · {{ row.比例尺 }}
          </option>
        </select>
      </label>
      <label class="filter-item">对照地层柱状
        <select v-model="stratumId" required>
          <option :value="undefined">请选择地层柱状</option>
          <option v-for="row in strata" :key="row.id" :value="row.id">
            {{ row.柱状编号 }} · {{ row.生效版本 }}
          </option>
        </select>
      </label>
      <button class="btn primary" type="submit">提交剖面送审</button>
    </form>
    <p v-else-if="searched">没有可配对的已确认剖面和柱状。</p>
    <h3>送审记录</h3>
    <p v-if="!releases.length">暂无送审。</p>
    <ul v-else>
      <li v-for="release in releases" :key="release.id">
        <button class="btn" type="button" @click="open(release)">
          {{ release.register }} · {{ release.section.drawnAt }} · {{ label(release) }}
        </button>
      </li>
    </ul>
    <section v-if="active" aria-label="剖面核对详情">
      <h3>剖面核对</h3>
      <p>{{ active.section.name }} · {{ active.section.scale }} · {{ active.section.drawnAt }}</p>
      <p v-if="active.section.note">{{ active.section.note }}</p>
      <p>对照 {{ active.stratum.number }} {{ active.stratum.version }} · {{ active.stratum.depth }} · {{ active.stratum.lithology }}</p>
      <p>{{ label(active) }}</p>
      <form v-if="!active.approval && !active.replacedAt" class="filter-bar" @submit.prevent="approve">
        <label class="filter-item">核准人<input v-model="reviewer" required /></label>
        <button class="btn primary" type="submit">核准本次送审</button>
      </form>
      <button v-if="active.approval" class="btn" type="button" @click="download(active)">下载剖面核准单</button>
    </section>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { approveSectionRelease, sectionReleases, sectionsForReview, strataForReview, submitSectionRelease } from '@/data/section-releases'
import type { SectionRelease } from '@/data/section-releases'

const register = ref('')
const searched = ref('')
const sectionId = ref<number>()
const stratumId = ref<number>()
const sections = ref<ReturnType<typeof sectionsForReview>>([])
const strata = ref<ReturnType<typeof strataForReview>>([])
const releases = ref(sectionReleases())
const active = ref<SectionRelease>()
const reviewer = ref('')
const message = ref('')

function query() {
  searched.value = register.value
  sections.value = sectionsForReview(searched.value)
  strata.value = strataForReview(searched.value)
  sectionId.value = undefined
  stratumId.value = undefined
}

function label(release: SectionRelease) {
  if (release.approval) return '已核准'
  return release.replacedAt ? '已换稿' : '待核准'
}

function open(release: SectionRelease) {
  active.value = release
  reviewer.value = ''
  message.value = ''
}

async function submit() {
  if (sectionId.value === undefined || stratumId.value === undefined) return
  try {
    const release = await submitSectionRelease(searched.value, sectionId.value, stratumId.value)
    releases.value = sectionReleases()
    open(release)
  } catch (error) {
    message.value = (error as Error).message
  }
}

async function approve() {
  if (!active.value) return
  try {
    active.value = await approveSectionRelease(active.value.id, reviewer.value)
    releases.value = sectionReleases()
    message.value = '已核准本次送审。'
  } catch (error) {
    message.value = (error as Error).message
  }
}

function download(release: SectionRelease) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(release, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `section-release-${release.id}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
</script>
