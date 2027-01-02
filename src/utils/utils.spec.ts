import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useCareerFilter } from '@/composables/useCareerFilter'
import { useCatalogStore } from '@/stores/catalog'
import { buildCareer } from '@/test/career'
import type { UserScores } from '@/types'
import { areaName, factorValue, formatScore, requiredFactors, weightedFactors } from './careers'
import { isPaesSubject, isScienceMention } from './paes'

const either = buildCareer({
  weights: { nem: 10, ranking: 20, lectora: 30, matematica: 30, matematica2: 0, historia: 10, ciencias: 10, historiaOCiencias: true },
})
const scores = (partial: Partial<UserScores>): UserScores => ({
  nem: null, ranking: null, lectora: null, matematica: null, matematica2: null, historia: null, ciencias: null, ...partial,
})

describe('utilidades de carreras', () => {
  it('formatea puntajes e indica cuando no se publican', () => {
    expect(formatScore(700)).toBe('700.0')
    expect(formatScore(null)).toBe('No publicado')
    expect(formatScore(null, '—')).toBe('—')
  })

  it('nombra el área con la etiqueta más específica disponible', () => {
    expect(areaName(buildCareer({ areaCode: 'salud' }))).toBe('Salud')
    expect(areaName(buildCareer({ areaCode: 'otra', areaLabel: 'Agro' }))).toBe('Agro')
    expect(areaName(buildCareer({}))).toBe('Sin área')
  })

  it('cuenta Historia o Ciencias como un solo factor', () => {
    expect(requiredFactors(either)).toEqual(['nem', 'ranking', 'lectora', 'matematica', 'historia'])
    expect(weightedFactors(either).at(-1)).toEqual({ key: 'historia', label: 'Historia o Ciencias (el mayor)', value: 10 })
  })

  it('usa el mayor entre Historia y Ciencias', () => {
    expect(factorValue(either, scores({ historia: 600, ciencias: 700 }), 'historia')).toBe(700)
    expect(factorValue(either, scores({}), 'historia')).toBeNull()
    expect(factorValue(either, scores({ nem: 650 }), 'nem')).toBe(650)
  })
})

describe('validaciones de la prueba', () => {
  it('reconoce materias y menciones válidas', () => {
    expect(isPaesSubject('lectora')).toBe(true)
    expect(isPaesSubject('musica')).toBe(false)
    expect(isScienceMention('fisica')).toBe(true)
    expect(isScienceMention(null)).toBe(false)
  })
})

describe('useCareerFilter', () => {
  it('filtra por nombre el catálogo o la lista indicada, sin distinguir mayúsculas', () => {
    setActivePinia(createPinia())
    useCatalogStore().careers = [buildCareer({ name: 'Medicina' }), buildCareer({ name: 'Derecho' })]
    const all = useCareerFilter()
    const own = useCareerFilter(ref([buildCareer({ name: 'Enfermería' })]))

    expect(all.filtered.value).toHaveLength(2)
    all.search.value = ' MEDI '
    expect(all.filtered.value.map((c) => c.name)).toEqual(['Medicina'])
    expect(own.filtered.value.map((c) => c.name)).toEqual(['Enfermería'])
  })
})
