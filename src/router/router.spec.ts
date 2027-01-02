import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import router from './index'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

const signIn = () => {
  const auth = useAuthStore()
  auth.user = { id: 'u1', email: 'ana@test.com' }
  auth.ready = true
}

describe('rutas', () => {
  it('cada ruta con vista puede cargarla', async () => {
    const loaders = router.getRoutes().flatMap((r) => (typeof r.components?.default === 'function' ? [r.components.default] : []))

    const views = await Promise.all(loaders.map((load) => (load as () => Promise<{ default: object }>)()))

    expect(views).toHaveLength(15)
    expect(views.every((v) => v.default)).toBe(true)
  })
})

describe('protección de rutas', () => {
  it('manda a iniciar sesión y recuerda el destino', async () => {
    await router.push('/puntajes')

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/puntajes')
  })

  it('deja ver el inicio sin sesión', async () => {
    await router.push('/')

    expect(router.currentRoute.value.name).toBe('home')
  })

  it('con sesión carga los datos de la cuenta antes de entrar', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [] })
    signIn()

    await router.push('/simulador')

    expect(router.currentRoute.value.name).toBe('simulator')
    expect(get.mock.calls.map((c) => c[0]).sort()).toEqual(['/careers', '/favorites', '/scores', '/universities'])
  })

  it('con sesión no vuelve a las pantallas de invitado', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [] })
    signIn()

    await router.push('/registro')

    expect(router.currentRoute.value.path).toBe('/')
  })
})
