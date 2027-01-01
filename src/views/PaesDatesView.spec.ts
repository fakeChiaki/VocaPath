import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import PaesDatesView from './PaesDatesView.vue'

describe('PaesDatesView', () => {
  it('avisa en español cuando las fechas no se pueden cargar', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('fallo'))

    const wrapper = mount(PaesDatesView)
    await flushPromises()

    expect(wrapper.text()).toContain('No se pudieron cargar las fechas.')
  })
})
