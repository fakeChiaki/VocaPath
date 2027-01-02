import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { buildCareer } from '@/test/career'
import { useCareerFilter } from './useCareerFilter'

describe('búsqueda de carreras sin distinguir tildes', () => {
  const careers = ref(['Psicología', 'Tecnología Médica', 'Tecnologia Medica', 'Derecho'].map((name) => buildCareer({ name })))

  it.each([
    ['psicologia', ['Psicología']],
    ['Tecnología Médica', ['Tecnología Médica', 'Tecnologia Medica']],
    ['tecnologia medica', ['Tecnología Médica', 'Tecnologia Medica']],
  ])('"%s" encuentra %j', (term, expected) => {
    setActivePinia(createPinia())
    const { search, filtered } = useCareerFilter(careers)

    search.value = term

    expect(filtered.value.map((c) => c.name)).toEqual(expected)
  })
})
