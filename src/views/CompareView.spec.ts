import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { useCatalogStore } from '@/stores/catalog'
import { useCompareStore } from '@/stores/compare'
import { buildCareer } from '@/test/career'
import CompareView from './CompareView.vue'

const medicina = buildCareer({ id: 'a', name: 'Medicina', cutoffScore: 882.3 })
const comercial = buildCareer({ id: 'b', name: 'Ingeniería Comercial', cutoffScore: 650 })

async function compareBoth(differences: [number | null, number | null]) {
  const get = vi.spyOn(api, 'get').mockResolvedValue({
    data: [
      { ...medicina, cutoffDifference: differences[0] },
      { ...comercial, cutoffDifference: differences[1] },
    ],
  })
  useCatalogStore().careers = [medicina, comercial]
  const compare = useCompareStore()
  compare.toggle('a')
  compare.toggle('b')
  const wrapper = mount(CompareView)
  await flushPromises()
  return { wrapper, get }
}

describe('CompareView: diferencia de puntaje de corte', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('muestra la diferencia que informa la API, con su signo', async () => {
    const { wrapper, get } = await compareBoth([232.3, -232.3])

    expect(get).toHaveBeenCalledWith('/careers/compare?ids=a,b')
    expect(wrapper.text()).toContain('Diferencia de corte')
    expect(wrapper.text()).toContain('+232.3')
    expect(wrapper.text()).toContain('-232.3')
  })

  it('indica que no está disponible si una carrera no publica su corte', async () => {
    const { wrapper } = await compareBoth([null, null])

    expect(wrapper.text()).toContain('Diferencia de corte')
    expect(wrapper.text()).toContain('No disponible')
  })
})
