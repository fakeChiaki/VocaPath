import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { useCatalogStore } from '@/stores/catalog'
import { useCompareStore } from '@/stores/compare'
import { useFavoritesStore } from '@/stores/favorites'
import { buildCareer } from '@/test/career'
import { mountAt } from '@/test/helpers'
import CareerDetailView from './CareerDetailView.vue'
import FavoritesView from './FavoritesView.vue'
import HomeView from './HomeView.vue'
import UniversitiesView from './UniversitiesView.vue'
import UniversityDetailView from './UniversityDetailView.vue'

const medicina = buildCareer({
  id: 'a',
  name: 'Medicina',
  cutoffScore: 882.3,
  curriculumUrl: 'https://www.ufro.cl/malla',
  profile: 'Perfil de egreso.',
})

beforeEach(() => {
  setActivePinia(createPinia())
  const catalog = useCatalogStore()
  catalog.careers = [medicina]
  catalog.universities = [
    { id: 'u1', name: 'UFRO', fullName: 'Universidad de La Frontera', city: 'Temuco', color: '#111111', websiteUrl: '' },
  ]
})

const click = async (wrapper: Awaited<ReturnType<typeof mountAt>>['wrapper'], text: string) => {
  await wrapper.findAll('button').find((b) => b.text().includes(text))!.trigger('click')
  await flushPromises()
}

describe('CareerDetailView', () => {
  it('muestra el detalle, con "No disponible" en los datos que faltan', async () => {
    const { wrapper } = await mountAt(CareerDetailView, '/carreras/a')

    expect(wrapper.text()).toContain('882.3')
    expect(wrapper.text()).toContain('No disponible')
    expect(wrapper.text()).toContain('No publicado')
    expect(wrapper.get('a').attributes('href')).toBe('https://www.ufro.cl/malla')
  })

  it.each([
    ['Volver a carreras', '/carreras'],
    ['Comparar carrera', '/comparar'],
    ['Simular postulación', '/simulador?career=a'],
  ])('el botón "%s" lleva a %s', async (label, destination) => {
    const { wrapper, router } = await mountAt(CareerDetailView, '/carreras/a')

    await click(wrapper, label)

    expect(router.currentRoute.value.fullPath).toBe(destination)
    expect(useCompareStore().count).toBe(label === 'Comparar carrera' ? 1 : 0)
  })

  it('agrega la carrera a favoritas', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({})
    const { wrapper } = await mountAt(CareerDetailView, '/carreras/a')

    await click(wrapper, 'Agregar a favoritas')

    expect(wrapper.text()).toContain('En favoritas')
  })

  it('avisa si la carrera no existe', async () => {
    const { wrapper, router } = await mountAt(CareerDetailView, '/carreras/zzz')

    expect(wrapper.text()).toContain('No encontramos esa carrera.')
    await click(wrapper, 'Volver')
    expect(router.currentRoute.value.path).toBe('/carreras')
  })
})

describe('FavoritesView', () => {
  it('invita a explorar cuando no hay favoritas', async () => {
    const { wrapper, router } = await mountAt(FavoritesView, '/favoritas')

    expect(wrapper.text()).toContain('Aún no tienes favoritas')
    await click(wrapper, 'Explorar carreras')
    expect(router.currentRoute.value.path).toBe('/carreras')
  })

  it('lista las favoritas que siguen en el catálogo', async () => {
    useFavoritesStore().ids = ['a', 'eliminada']
    const { wrapper } = await mountAt(FavoritesView, '/favoritas')

    expect(wrapper.text()).toContain('Medicina')
    expect(wrapper.findAll('button')).toHaveLength(1)
  })
})

describe('universidades', () => {
  it('cuenta las carreras y abre la universidad', async () => {
    const { wrapper, router } = await mountAt(UniversitiesView, '/universidades')

    expect(wrapper.text()).toContain('1 carreras disponibles')
    await wrapper.findAll('div').find((d) => d.text().startsWith('UFRO') && d.element.children.length === 4)!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/universidades/u1')
  })

  it('filtra sus carreras, marca favoritas y abre el detalle', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({})
    const { wrapper, router } = await mountAt(UniversityDetailView, '/universidades/u1')

    await wrapper.get('input').setValue('derecho')
    expect(wrapper.text()).not.toContain('Medicina')
    await wrapper.get('input').setValue('medi')

    await wrapper.get('button[aria-label="Agregar a favoritas"]').trigger('click')
    expect(post).toHaveBeenCalledWith('/favorites/a')

    await wrapper.findAll('div').find((d) => d.text() === 'Medicina')!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/carreras/a')
  })

  it.each(['/universidades/u1', '/universidades/zzz'])('permite volver desde %s', async (path) => {
    const { wrapper, router } = await mountAt(UniversityDetailView, path)

    await click(wrapper, 'olver a universidades')

    expect(router.currentRoute.value.path).toBe('/universidades')
  })
})

describe('HomeView', () => {
  it('muestra las cifras del catálogo cuando está cargado', async () => {
    useCatalogStore().loaded = true
    const { wrapper } = await mountAt(HomeView)

    expect(wrapper.text()).toContain('1universidades')
    expect(wrapper.text()).toContain('4pruebas PAES')
  })

  it('el ejemplo de simulación no dice "Quedas" con un puntaje bajo el corte', async () => {
    const { wrapper } = await mountAt(HomeView)
    const text = wrapper.text()
    const score = Number(text.match(/Tu puntaje ([\d.]+)/)![1])
    const cutoff = Number(text.match(/Corte ([\d.]+)/)![1])

    expect(text).toContain('Quedas')
    expect(score).toBeGreaterThanOrEqual(cutoff)
  })
})
