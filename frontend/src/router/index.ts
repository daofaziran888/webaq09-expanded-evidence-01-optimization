import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import DrillMapChecks from '@/views/DrillMapChecks.vue'
import FieldHandoffs from '@/views/FieldHandoffs.vue'
import FollowupDispatch from '@/views/FollowupDispatch.vue'
import LogMeasurements from '@/views/LogMeasurements.vue'
import RouteCoverage from '@/views/RouteCoverage.vue'
import SampleIntake from '@/views/SampleIntake.vue'
import SectionReleases from '@/views/SectionReleases.vue'
import InstrumentRuns from '@/views/InstrumentRuns.vue'
import PerformanceHandoffs from '@/views/PerformanceHandoffs.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/drill-map-checks', name: 'drill-map-checks', component: DrillMapChecks },
    { path: '/field-handoffs', name: 'field-handoffs', component: FieldHandoffs },
    { path: '/followup-dispatch', name: 'followup-dispatch', component: FollowupDispatch },
    { path: '/log-measurements', name: 'log-measurements', component: LogMeasurements },
    { path: '/section-releases', name: 'section-releases', component: SectionReleases },
    { path: '/route-coverage', name: 'route-coverage', component: RouteCoverage },
    { path: '/sample-intake', name: 'sample-intake', component: SampleIntake },
    { path: '/instrument-runs', name: 'instrument-runs', component: InstrumentRuns },
    { path: '/performance-handoffs', name: 'performance-handoffs', component: PerformanceHandoffs },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
