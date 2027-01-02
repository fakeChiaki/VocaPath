import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { useCatalogStore } from '@/stores/catalog'
import { useScoresStore } from '@/stores/scores'
import { buildCareer } from '@/test/career'
import { apiError, mountAt } from '@/test/helpers'
import type { SimulationResult } from '@/types/api'
import SimulatorView from './SimulatorView.vue'
import VocationalTestView from './VocationalTestView.vue'

const career = buildCareer({ id: 'a', name: 'Medicina', cutoffScore: 700 })

beforeEach(() => {
  setActivePinia(createPinia())
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  useCatalogStore().careers = [career]
})

const simulation = (partial: Partial<SimulationResult>): SimulationResult => ({
  career: { id: 'a', name: 'Medicina', universityName: 'UFRO', cutoffScore: 700 },
  status: 'success',
  missingFactors: [],
  missingAnyOf: null,
  weightedScore: null,
  ...partial,
})

async function simulate(partial: Partial<SimulationResult>) {
  const get = vi.spyOn(api, 'get').mockResolvedValue({ data: simulation(partial) })
  const mounted = await mountAt(SimulatorView, '/simulador?career=a')
  expect(get).toHaveBeenCalledWith('/simulator/a')
  return mounted
}

describe('SimulatorView', () => {
  it.each([
    ['success', 750, '¡Alcanzas el puntaje de corte!', '+50.0'],
    ['not_enough', 650, 'Aún no alcanzas el corte', '-50.0'],
  ] as const)('resultado %s', async (status, weightedScore, title, difference) => {
    Object.assign(useScoresStore().values, { nem: 700, ranking: 700, lectora: 700, matematica: 800 })

    const { wrapper } = await simulate({ status, weightedScore })

    expect(wrapper.text()).toContain(title)
    expect(wrapper.text()).toContain(difference)
    expect(wrapper.text()).toContain('240.0')
  })

  it('lista los puntajes que faltan', async () => {
    const { wrapper } = await simulate({
      status: 'missing_scores',
      missingFactors: ['nem'],
      missingAnyOf: ['historia', 'ciencias'],
    })

    expect(wrapper.text()).toContain('NEM, Historia o Ciencias (el mayor).')
  })

  it('explica que la carrera no publica su corte', async () => {
    const { wrapper } = await simulate({ status: 'cutoff_unavailable' })

    expect(wrapper.text()).toContain('no publica su puntaje de corte')
  })

  it('permite reintentar tras un error', async () => {
    const get = vi.spyOn(api, 'get').mockRejectedValueOnce(apiError(500, 'Error del simulador'))
    const { wrapper } = await mountAt(SimulatorView, '/simulador?career=a')
    expect(wrapper.text()).toContain('Error del simulador')

    get.mockResolvedValue({ data: simulation({ status: 'cutoff_unavailable' }) })
    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('no publica su puntaje de corte')
  })

  it('simula al elegir una carrera y sigue los cambios de la dirección', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: simulation({ status: 'cutoff_unavailable' }) })
    const { wrapper, router } = await mountAt(SimulatorView, '/simulador')
    expect(get).not.toHaveBeenCalled()

    await wrapper.get('select').setValue('a')
    await flushPromises()
    expect(get).toHaveBeenCalledTimes(1)

    await router.push('/simulador?career=otra')
    await router.push('/simulador')
    await flushPromises()
    expect(wrapper.get<HTMLSelectElement>('select').element.value).toBe('')
  })
})

const questions = [
  { id: 'q1', text: 'Pregunta uno', options: [{ id: 'o1', label: 'Sí' }, { id: 'o2', label: 'No' }] },
  { id: 'q2', text: 'Pregunta dos', options: [{ id: 'o3', label: 'Quizás' }] },
]
const recommended = Array.from({ length: 8 }, (_, i) =>
  buildCareer({ id: `c${i}`, name: `Carrera ${i}`, areaCode: 'salud', profile: i === 0 ? 'Cuida personas. Y más.' : null }),
)

type Wrapper = Awaited<ReturnType<typeof mountAt>>['wrapper']
async function click(wrapper: Wrapper, text: string) {
  await wrapper.findAll('button').find((b) => b.text().includes(text))!.trigger('click')
  await flushPromises()
}

async function answerAll() {
  vi.spyOn(api, 'get').mockResolvedValue({ data: questions })
  const mounted = await mountAt(VocationalTestView, '/test-vocacional')
  await click(mounted.wrapper, 'Sí')
  await click(mounted.wrapper, 'Siguiente')
  await click(mounted.wrapper, 'Atrás')
  await click(mounted.wrapper, 'Siguiente')
  await click(mounted.wrapper, 'Quizás')
  await click(mounted.wrapper, 'Ver resultados')
  return mounted
}

describe('VocationalTestView', () => {
  it('no deja avanzar sin responder', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: questions })
    const { wrapper } = await mountAt(VocationalTestView, '/test-vocacional')

    await click(wrapper, 'Siguiente')

    expect(wrapper.text()).toContain('Pregunta uno')
  })

  it('recomienda carreras según las respuestas y permite repetir', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      data: { attemptId: 't1', affinity: {}, topAreas: ['salud', 'social'], recommendedCareers: recommended },
    })

    const { wrapper } = await answerAll()

    expect(post).toHaveBeenCalledWith('/vocational-tests/attempts', {
      answers: [
        { questionId: 'q1', optionId: 'o1' },
        { questionId: 'q2', optionId: 'o3' },
      ],
    })
    expect(wrapper.text()).toContain('Salud y Ciencias Sociales')
    expect(wrapper.text()).toContain('Encaja con tu interés en salud: Cuida personas.')
    expect(wrapper.findAll('a')).toHaveLength(6)

    await click(wrapper, 'Ver más carreras (2)')
    expect(wrapper.findAll('a')).toHaveLength(8)

    await click(wrapper, 'Repetir test')
    expect(wrapper.text()).toContain('Pregunta uno')
  })

  it('muestra el error al enviar sin perder la pregunta', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(apiError(500, 'No se pudo evaluar'))

    const { wrapper } = await answerAll()

    expect(wrapper.text()).toContain('No se pudo evaluar')
    expect(wrapper.text()).toContain('Pregunta dos')
  })

  it('permite reintentar si las preguntas no cargan', async () => {
    const get = vi.spyOn(api, 'get').mockRejectedValueOnce(new Error('x'))
    const { wrapper } = await mountAt(VocationalTestView, '/test-vocacional')
    expect(wrapper.text()).toContain('No se pudo cargar el test.')

    get.mockResolvedValue({ data: questions })
    await click(wrapper, 'Reintentar')

    expect(wrapper.text()).toContain('Pregunta uno')
  })
})
