import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { notifySessionExpired, setSessionExpiredHandler } from '@/api/session'
import { useCatalogStore } from '@/stores/catalog'
import { useFavoritesStore } from '@/stores/favorites'
import { useScoresStore } from '@/stores/scores'
import { mountAt } from '@/test/helpers'
import App from './App.vue'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('App', () => {
  it('muestra los errores de los datos, permite cerrarlos y reintentar el catálogo', async () => {
    useCatalogStore().error = 'Falló el catálogo'
    useFavoritesStore().error = 'Falló favoritas'
    useScoresStore().error = 'Falló puntajes'
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [] })
    const { wrapper } = await mountAt(App)

    expect(wrapper.findAll('[role="alert"]')).toHaveLength(3)
    for (const button of wrapper.findAll('[role="alert"] button').reverse()) await button.trigger('click')
    await flushPromises()

    expect(get).toHaveBeenCalledWith('/careers')
    expect(wrapper.findAll('[role="alert"]')).toHaveLength(0)
  })

  it('al vencer la sesión lleva a iniciar sesión', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    setSessionExpiredHandler(() => {})
    document.body.innerHTML = '<div id="app"></div>'
    await import('./main')
    const { default: router } = await import('./router')
    const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
    router.currentRoute.value = { ...router.currentRoute.value, fullPath: '/puntajes', meta: {} }

    notifySessionExpired()

    expect(push).toHaveBeenCalledWith({ name: 'login', query: { redirect: '/puntajes' } })
  })
})
