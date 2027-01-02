import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { useFavoritesStore } from '@/stores/favorites'
import { buildCareer } from '@/test/career'
import { mountAt } from '@/test/helpers'
import CareerCard from './careers/CareerCard.vue'
import AppNavbar from './layout/AppNavbar.vue'

beforeEach(() => setActivePinia(createPinia()))

const Card = defineComponent({ render: () => h(CareerCard, { career: buildCareer({ id: 'a', name: 'Medicina' }) }) })

describe('CareerCard', () => {
  it('abre el detalle al pulsar la tarjeta', async () => {
    const { wrapper, router } = await mountAt(Card, '/carreras')

    await wrapper.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/carreras/a')
  })

  it('marca como favorita sin abrir el detalle', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({})
    const { wrapper, router } = await mountAt(Card, '/carreras')

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(post).toHaveBeenCalledWith('/favorites/a')
    expect(wrapper.get('button').attributes('aria-label')).toBe('Quitar de favoritas')
    expect(router.currentRoute.value.path).toBe('/carreras')
  })
})

describe('AppNavbar', () => {
  it('ofrece ingresar o crear cuenta a un visitante', async () => {
    const { wrapper } = await mountAt(AppNavbar)

    expect(wrapper.text()).toContain('Iniciar sesión')
    expect(wrapper.text()).not.toContain('Simulador')
  })

  it('muestra el menú y las favoritas, y permite cerrar sesión', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({})
    useAuthStore().user = { id: 'u1', email: 'ana@test.com' }
    useFavoritesStore().ids = ['a', 'b']
    const { wrapper, router } = await mountAt(AppNavbar)

    expect(wrapper.text()).toContain('Simulador')
    expect(wrapper.text()).toContain('♥ 2')
    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(useAuthStore().isAuthenticated).toBe(false)
    expect(router.currentRoute.value.path).toBe('/login')
  })
})
