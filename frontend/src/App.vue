<template>
  <div class="app-shell">
    <aside class="app-side">
      <h1 class="app-title">地质踏勘记录台</h1>
      <nav class="nav-list">
        <RouterLink v-for="item in navItems" :key="item.path" :to="item.path" class="nav-item">
          {{ item.label }}
        </RouterLink>
        <RouterLink to="/route-coverage" class="nav-item">路线照片验收</RouterLink>
        <RouterLink to="/drill-map-checks" class="nav-item">钻孔图幅核查</RouterLink>
        <RouterLink to="/sample-intake" class="nav-item">实验室收样</RouterLink>
        <RouterLink to="/instrument-runs" class="nav-item">仪器操作登记</RouterLink>
        <RouterLink to="/field-handoffs" class="nav-item">现场交接</RouterLink>
        <RouterLink to="/followup-dispatch" class="nav-item">补查派单</RouterLink>
        <RouterLink to="/log-measurements" class="nav-item">标架测量</RouterLink>
        <RouterLink to="/section-releases" class="nav-item">手绘剖面送审</RouterLink>
        <a href="./desk.html" class="nav-item">性能剖析看板</a>
        <RouterLink to="/performance-handoffs" class="nav-item">性能报告交接</RouterLink>
      </nav>
    </aside>
    <main class="app-main">
      <header class="app-head">
        <span class="head-desc">记录野外地质踏勘的路线、露头、产状和样品数据。</span>
      </header>
      <RouterView :key="$route.path" />
    </main>
  </div>
</template>

<script setup lang="ts">
const navItems = [{ label: "运营概览", path: "/" }, { label: "露头记录", path: "/outcrop" }, { label: "踏勘路线", path: "/traverse" }, { label: "化石采集", path: "/fossil" }, { label: "地层柱状", path: "/stratum" }, { label: "野外照片", path: "/photo_doc" }, { label: "手绘剖面", path: "/sketch_map" }, { label: "样品袋号", path: "/sample_bag" }, { label: "产状测量", path: "/strike_dip" }, { label: "薄片编号", path: "/thin_section" }, { label: "地球化学", path: "/geochem" }, { label: "年龄测定", path: "/age_data" }, { label: "接触关系", path: "/contact" }, { label: "节理统计", path: "/joint_set" }, { label: "褶皱要素", path: "/fold_data" }, { label: "钻孔编录", path: "/drill_log" }, { label: "图幅索引", path: "/map_sheet" }, { label: "仪器校准", path: "/equip_calib" }, { label: "野外日志", path: "/field_log" }]
</script>
