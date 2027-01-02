<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { api } from '@/api/client'
import type { ScoreFactor } from '@/types'
import type { Career, ComparedCareer } from '@/types/api'
import { SCORE_FACTORS, FACTOR_LABELS, formatScore, formatDecimal, NO_DATA } from '@/utils/careers'
import { useCatalogStore } from '@/stores/catalog'
import { useCareerFilter } from '@/composables/useCareerFilter'
import { useCompareStore } from '@/stores/compare'
import CareerSearchBar from '@/components/careers/CareerSearchBar.vue'

const compare = useCompareStore()
const catalog = useCatalogStore()
const { search, filtered } = useCareerFilter()

const selected = computed<Career[]>(() => compare.ids.map((id) => catalog.getCareer(id)).filter((c): c is Career => !!c))

// La diferencia de corte la calcula la API; mientras no responda la fila queda como "No disponible".
const differences = ref<Record<string, number | null>>({})

watch(
  () => compare.ids.join(','),
  async (ids) => {
    differences.value = {}
    if (!compare.hasTwo) return
    try {
      const { data } = await api.get<ComparedCareer[]>(`/careers/compare?ids=${ids}`)
      // Si la selección cambió mientras llegaba la respuesta, se descarta.
      if (ids !== compare.ids.join(',')) return
      differences.value = Object.fromEntries(data.map((c) => [c.id, c.cutoffDifference]))
    } catch {
      // Sin diferencia el resto de la comparación se muestra igual.
    }
  },
  { immediate: true },
)

function formatDifference(value: number | null | undefined): string {
  if (value == null) return NO_DATA
  return `${value > 0 ? '+' : ''}${formatDecimal(value)}`
}

interface ComparisonRow {
  label: string
  a: string
  b: string
  aColor: string
  bColor: string
}

const NEUTRAL = '#0f172a'
const BEST = '#059669'

// Resalta en verde el valor "mejor" solo cuando más alto = objetivamente mejor (p. ej. vacantes).
// Para corte, puntajes y ponderaciones un número mayor no significa "mejor carrera", así que quedan neutros.
function colorHigherIsBetter(a: number, b: number): [string, string] {
  if (a === b) return [NEUTRAL, NEUTRAL]
  return a > b ? [BEST, NEUTRAL] : [NEUTRAL, BEST]
}

// Con "Historia o Ciencias" el peso se declara una sola vez, en la fila de Historia.
function weightOf(career: Career, factor: ScoreFactor): number {
  return career.weights.historiaOCiencias && factor === 'ciencias' ? 0 : career.weights[factor]
}

function weightText(career: Career, factor: ScoreFactor): string {
  const weight = weightOf(career, factor)
  if (career.weights.historiaOCiencias && factor === 'ciencias') return '—'
  return career.weights.historiaOCiencias && factor === 'historia' ? `${weight}% (o Ciencias)` : `${weight}%`
}

const rows = computed<ComparisonRow[]>(() => {
  const [ca, cb] = selected.value
  if (!ca || !cb) return []

  const out: ComparisonRow[] = []

  out.push({ label: 'Puntaje de corte', a: formatScore(ca.cutoffScore), b: formatScore(cb.cutoffScore), aColor: NEUTRAL, bColor: NEUTRAL })

  out.push({ label: 'Diferencia de corte', a: formatDifference(differences.value[ca.id]), b: formatDifference(differences.value[cb.id]), aColor: NEUTRAL, bColor: NEUTRAL })

  out.push({ label: 'Primer seleccionado', a: formatScore(ca.firstSelectedScore), b: formatScore(cb.firstSelectedScore), aColor: NEUTRAL, bColor: NEUTRAL })

  const [vacantesAColor, vacantesBColor] = colorHigherIsBetter(ca.vacantes, cb.vacantes)
  out.push({ label: 'Vacantes', a: String(ca.vacantes), b: String(cb.vacantes), aColor: vacantesAColor, bColor: vacantesBColor })

  out.push({ label: 'Duración', a: ca.duration ?? NO_DATA, b: cb.duration ?? NO_DATA, aColor: NEUTRAL, bColor: NEUTRAL })

  for (const k of SCORE_FACTORS) {
    if (weightOf(ca, k) === 0 && weightOf(cb, k) === 0) continue
    out.push({ label: `Ponderación ${FACTOR_LABELS[k]}`, a: weightText(ca, k), b: weightText(cb, k), aColor: NEUTRAL, bColor: NEUTRAL })
  }

  return out
})
</script>

<template>
  <section class="animate-vp-fade">
    <div class="mb-5.5">
      <h1 class="mb-2 font-display text-4xl font-bold tracking-tight">Comparación de carreras</h1>
      <p class="text-base text-slate-500">Selecciona dos carreras del listado para verlas lado a lado.</p>
    </div>

    <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[340px_1fr]">
      <div class="rounded-[18px] border border-line bg-white p-4">
        <CareerSearchBar v-model="search" placeholder="Buscar carrera…" class="mb-3.5" />
        <div class="mb-2.5 flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-400">{{ compare.count }} / 2 seleccionadas</span>
          <button
            v-if="compare.count > 0"
            class="cursor-pointer border-none bg-transparent text-xs font-semibold text-rose-600"
            @click="compare.clear"
          >
            Limpiar
          </button>
        </div>
        <div class="flex max-h-[520px] flex-col gap-2 overflow-y-auto">
          <button
            v-for="c in filtered"
            :key="c.id"
            class="flex cursor-pointer items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-3 text-left"
            :class="
              compare.has(c.id)
                ? 'border-blue-600 bg-[#e7f0ff]'
                : 'border-line bg-white hover:border-blue-200'
            "
            @click="compare.toggle(c.id)"
          >
            <span
              class="flex size-6.5 shrink-0 items-center justify-center rounded-lg text-sm font-bold"
              :class="compare.has(c.id) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'"
            >
              {{ compare.has(c.id) ? compare.ids.indexOf(c.id) + 1 : '' }}
            </span>
            <span class="min-w-0">
              <span class="block font-display text-sm font-semibold">{{ c.name }}</span>
              <span class="block text-xs text-slate-500">{{ c.universityName }}</span>
            </span>
          </button>
        </div>
      </div>

      <div>
        <template v-if="compare.hasTwo">
          <div class="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div v-for="c in selected" :key="c.id" class="relative rounded-[18px] border border-line bg-white p-5.5">
              <button
                class="absolute top-3.5 right-3.5 flex size-7 cursor-pointer items-center justify-center rounded-lg border-none bg-slate-100 text-sm text-slate-500"
                aria-label="Quitar de la comparación"
                @click="compare.toggle(c.id)"
              >
                ✕
              </button>
              <span class="rounded-full px-2.5 py-1 text-[11px] font-bold text-white" :style="{ background: catalog.universityColor(c.universityName) }">
                {{ c.universityName }}
              </span>
              <div class="mt-3 mb-1.5 font-display text-[19px] font-bold">{{ c.name }}</div>
              <div v-if="c.profile" class="text-[13px] leading-relaxed text-slate-500">{{ c.profile }}</div>
            </div>
          </div>

          <div class="overflow-hidden rounded-[18px] border border-line bg-white">
            <div
              v-for="(r, i) in rows"
              :key="r.label"
              class="grid grid-cols-[1fr_1.3fr_1fr] items-center px-5.5 py-3.5"
              :class="i < rows.length - 1 ? 'border-b border-slate-100' : ''"
            >
              <div class="font-display text-base font-bold" :style="{ color: r.aColor }">{{ r.a }}</div>
              <div class="text-center text-[13px] font-semibold text-slate-500">{{ r.label }}</div>
              <div class="text-right font-display text-base font-bold" :style="{ color: r.bColor }">{{ r.b }}</div>
            </div>
          </div>
        </template>

        <div v-else class="rounded-[18px] border-2 border-dashed border-[#d6e0ee] bg-white px-6 py-16 text-center">
          <div class="mb-1.5 font-display text-lg font-bold">Selecciona 2 carreras para comparar</div>
          <div class="text-sm text-slate-500">Elige desde el listado de la izquierda. La comparación aparecerá aquí.</div>
        </div>
      </div>
    </div>
  </section>
</template>
