import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useCatalogStore } from '@/stores/catalog'
import { buildCareer } from '@/test/career'
import CareersView from './CareersView.vue'

const EMPTY = 'No encontramos carreras con ese nombre.'

const mountView = () => mount(CareersView, { global: { stubs: { CareerCard: true } } })

describe('CareersView: búsqueda sin resultados', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useCatalogStore().careers = [buildCareer({ name: 'Medicina' })]
  })

  it('explica que ninguna carrera coincide', async () => {
    const wrapper = mountView()

    await wrapper.get('input').setValue('astronáutica')

    expect(wrapper.text()).toContain(EMPTY)
  })

  it('no muestra el aviso cuando hay resultados', async () => {
    const wrapper = mountView()

    await wrapper.get('input').setValue('medi')

    expect(wrapper.text()).not.toContain(EMPTY)
  })
})
