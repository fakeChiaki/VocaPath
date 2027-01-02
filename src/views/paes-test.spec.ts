import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { useScoresStore } from '@/stores/scores'
import { apiError, mountAt } from '@/test/helpers'
import PaesTestSubjectView from './PaesTestSubjectView.vue'
import PaesTestView from './PaesTestView.vue'

const questions = [{ id: 'q1', text: '¿Cuánto es 1 + 1?', options: ['1', '2'] }]
const attempt = {
  attemptId: 't1',
  score: 1000,
  correctCount: 1,
  totalCount: 1,
  review: [{ questionId: 'q1', text: '¿Cuánto es 1 + 1?', options: ['1', '2'], correctIndex: 1, selectedIndex: 0 }],
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

type Wrapper = Awaited<ReturnType<typeof mountAt>>['wrapper']
const button = (wrapper: Wrapper, text: string) => wrapper.findAll('button').find((b) => b.text().includes(text))!
async function click(wrapper: Wrapper, text: string) {
  await button(wrapper, text).trigger('click')
  await flushPromises()
}

async function takeTest() {
  vi.spyOn(api, 'get').mockResolvedValue({ data: questions })
  const mounted = await mountAt(PaesTestSubjectView, '/prueba-paes/matematica')
  await click(mounted.wrapper, '2')
  await click(mounted.wrapper, 'Finalizar')
  return mounted
}

describe('PaesTestView', () => {
  it('lista las materias con el puntaje obtenido', async () => {
    useScoresStore().applyAttempt('lectora', 800)
    const { wrapper } = await mountAt(PaesTestView, '/prueba-paes')

    expect(wrapper.text()).toContain('800 pts')
    expect(wrapper.findAll('a')).toHaveLength(4)
  })
})

describe('PaesTestSubjectView: rendir', () => {
  it('no deja enviar hasta responder todo', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: questions })
    const { wrapper } = await mountAt(PaesTestSubjectView, '/prueba-paes/matematica')

    expect(button(wrapper, 'Responde todas').attributes('disabled')).toBeDefined()
  })

  it('envía las respuestas, muestra la revisión y guarda el puntaje', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: attempt })

    const { wrapper } = await takeTest()

    expect(post).toHaveBeenCalledWith('/paes-tests/attempts', {
      subject: 'matematica',
      mencion: 'ninguna',
      answers: [{ questionId: 'q1', selectedIndex: 1 }],
    })
    expect(wrapper.text()).toContain('Respuestas correctas: 1 / 1')
    expect(wrapper.text()).toContain('✓')
    expect(wrapper.text()).toContain('✗')
    expect(useScoresStore().values.matematica).toBe(1000)

    await click(wrapper, '1')
    await click(wrapper, 'Reintentar')
    expect(wrapper.text()).toContain('0 de 1 respondidas')
  })

  it.each([
    [false, 0],
    [true, 1],
  ])('pide confirmación antes de reemplazar un puntaje manual (acepta: %s)', async (accepted, sends) => {
    useScoresStore().values.matematica = 600
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(accepted)
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: attempt })

    await takeTest()

    expect(confirm).toHaveBeenCalledOnce()
    expect(post).toHaveBeenCalledTimes(sends)
  })

  it('muestra el error al enviar', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(apiError(400, 'Faltan respuestas'))

    const { wrapper } = await takeTest()

    expect(wrapper.get('[role="alert"]').text()).toBe('Faltan respuestas')
  })

  it('muestra el error al cargar las preguntas', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(apiError(500, 'Sin preguntas'))
    const { wrapper } = await mountAt(PaesTestSubjectView, '/prueba-paes/lectora')

    expect(wrapper.get('[role="alert"]').text()).toBe('Sin preguntas')
  })

  it('vuelve a las materias si la materia no existe', async () => {
    const { router } = await mountAt(PaesTestSubjectView, '/prueba-paes/musica')

    expect(router.currentRoute.value.path).toBe('/prueba-paes')
  })

  it('en Ciencias pide elegir una mención', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: questions })
    const { wrapper, router } = await mountAt(PaesTestSubjectView, '/prueba-paes/ciencias')

    expect(get).not.toHaveBeenCalled()
    await click(wrapper, 'Física')

    expect(router.currentRoute.value.query.mention).toBe('fisica')
    expect(get).toHaveBeenCalledWith('/paes-tests/questions', { params: { subject: 'ciencias', mencion: 'fisica' } })
    expect(wrapper.text()).toContain('Ciencias · Mención Física')
  })
})

describe('PaesTestSubjectView: revisar', () => {
  it('muestra el último intento y vuelve a la prueba al reintentar', async () => {
    const get = vi.spyOn(api, 'get').mockImplementation(async (url) => ({
      data: url.includes('attempts') ? attempt : questions,
    }))
    const { wrapper, router } = await mountAt(PaesTestSubjectView, '/prueba-paes/lectora?review=1')

    expect(get).toHaveBeenCalledWith('/paes-tests/attempts/lectora', { params: {} })
    await click(wrapper, 'Reintentar')
    expect(router.currentRoute.value.query.review).toBeUndefined()
  })

  it('en Ciencias abre la mención rendida más recientemente', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (_url, config) => {
      const { mencion } = config!.params as { mencion: string }
      if (mencion === 'quimica') throw apiError(404)
      return { data: { ...attempt, createdAt: mencion === 'fisica' ? '2027-01-02' : '2027-01-01' } }
    })
    const { router } = await mountAt(PaesTestSubjectView, '/prueba-paes/ciencias?review=1')

    expect(router.currentRoute.value.query.mention).toBe('fisica')
  })

  it('en Ciencias avisa si no hay ninguna prueba rendida', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(apiError(404))
    const { wrapper } = await mountAt(PaesTestSubjectView, '/prueba-paes/ciencias?review=1')

    expect(wrapper.text()).toContain('No hay una prueba rendida para esta materia.')
  })
})
