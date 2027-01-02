import axios from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { getAccessToken, hasSessionHint, setAccessToken, setSessionHint } from '@/api/session'
import { buildCareer } from '@/test/career'
import { apiError } from '@/test/helpers'
import { useAuthStore } from './auth'
import { useCatalogStore } from './catalog'
import { useCompareStore } from './compare'
import { useFavoritesStore } from './favorites'
import { useScoresStore } from './scores'

const token = `x.${btoa(JSON.stringify({ sub: 'u1', email: 'ana@test.com' }))}.y`

beforeEach(() => {
  setActivePinia(createPinia())
  setAccessToken(null)
  localStorage.clear()
})

describe('auth', () => {
  it('no pide renovar a quien nunca inició sesión', async () => {
    const refresh = vi.spyOn(axios, 'post')
    const auth = useAuthStore()

    await auth.init()
    expect(refresh).not.toHaveBeenCalled()
    expect(auth.ready).toBe(true)
    expect(auth.isAuthenticated).toBe(false)
  })

  it('recupera la sesión al abrir la app, una sola vez', async () => {
    setSessionHint(true)
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: { accessToken: token } })
    const auth = useAuthStore()

    await auth.init()
    await auth.init()
    expect(auth.user).toEqual({ id: 'u1', email: 'ana@test.com' })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('olvida la sesión si la cookie ya no sirve', async () => {
    setSessionHint(true)
    vi.spyOn(axios, 'post').mockRejectedValue(apiError(401))
    const auth = useAuthStore()

    await auth.init()
    expect(auth.isAuthenticated).toBe(false)
    expect(hasSessionHint()).toBe(false)
  })

  it('registra e inicia sesión', async () => {
    const post = vi
      .spyOn(api, 'post')
      .mockResolvedValue({ data: { accessToken: 'abc', user: { id: 'u1', email: 'ana@test.com' } } })
    const auth = useAuthStore()
    const data = { name: 'Ana', email: 'ana@test.com', password: 'clave1234', confirmPassword: 'clave1234' }

    await auth.register(data)
    await auth.login(data.email, data.password)
    expect(post).toHaveBeenNthCalledWith(1, '/auth/register', data)
    expect(auth.isAuthenticated).toBe(true)
    expect(getAccessToken()).toBe('abc')
  })

  it('cierra la sesión y limpia los datos aunque no haya conexión', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new Error('sin red'))
    const auth = useAuthStore()
    auth.user = { id: 'u1', email: 'ana@test.com' }
    useFavoritesStore().ids = ['a']
    useScoresStore().values.nem = 700

    await auth.logout()
    expect(auth.isAuthenticated).toBe(false)
    expect(useFavoritesStore().ids).toEqual([])
    expect(useScoresStore().values.nem).toBeNull()
  })
})

describe('catalog', () => {
  const university = { id: 'u1', name: 'UFRO', color: '#111111' }
  const catalogGet = () =>
    vi.spyOn(api, 'get').mockImplementation(async (url) => ({
      data: url === '/careers' ? [buildCareer({ id: 'b', name: 'Medicina' }), buildCareer({ id: 'a', name: 'Agronomía' })] : [university],
    }))

  it('carga una sola vez y ordena por nombre', async () => {
    const get = catalogGet()
    const catalog = useCatalogStore()

    await Promise.all([catalog.load(), catalog.load()])
    await catalog.load()
    expect(get).toHaveBeenCalledTimes(2)
    expect(catalog.careers.map((c) => c.name)).toEqual(['Agronomía', 'Medicina'])
    expect(catalog.getCareer('a')?.name).toBe('Agronomía')
    expect(catalog.getUniversity('u1')?.name).toBe('UFRO')
    expect(catalog.universityColor('UFRO')).toBe('#111111')
    expect(catalog.universityColor('Otra')).toBe('#2563eb')
  })

  it('guarda el error y permite reintentar', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('x'))
    const catalog = useCatalogStore()

    await catalog.load()
    expect(catalog.error).toBe('No se pudo cargar el catálogo de carreras.')
    expect(catalog.loaded).toBe(false)

    catalogGet()
    await catalog.load()
    expect(catalog.error).toBe('')
    expect(catalog.loaded).toBe(true)
  })
})

describe('compare', () => {
  it('mantiene como máximo dos carreras', () => {
    const compare = useCompareStore()
    compare.toggle('a')
    compare.toggle('b')
    compare.toggle('c')
    expect(compare.ids).toEqual(['b', 'c'])
    compare.toggle('b')
    expect(compare.count).toBe(1)
    compare.clear()
    expect(compare.ids).toEqual([])
  })
})

describe('favorites', () => {
  it('carga las favoritas de la cuenta una vez', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 'a' }] })
    const favorites = useFavoritesStore()

    await favorites.load()
    await favorites.load()
    expect(favorites.ids).toEqual(['a'])
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('informa si no puede cargarlas', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('x'))
    const favorites = useFavoritesStore()

    await favorites.load()
    expect(favorites.error).toBe('No se pudieron cargar tus favoritas.')
  })

  it('agrega y quita', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({})
    const remove = vi.spyOn(api, 'delete').mockResolvedValue({})
    const favorites = useFavoritesStore()

    await favorites.toggle('a')
    expect(favorites.count).toBe(1)
    await favorites.toggle('a')
    expect(favorites.count).toBe(0)
    expect(post).toHaveBeenCalledWith('/favorites/a')
    expect(remove).toHaveBeenCalledWith('/favorites/a')
  })

  it('deshace el cambio y muestra el motivo si la API lo rechaza', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(apiError(409, 'Máximo 10 favoritas'))
    const favorites = useFavoritesStore()

    await favorites.toggle('a')
    expect(favorites.ids).toEqual([])
    expect(favorites.error).toBe('Máximo 10 favoritas')
  })
})

describe('scores', () => {
  it('carga los puntajes y recuerda cuáles vienen de una prueba', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({
      data: [
        { factor: 'nem', value: 700, source: 'manual' },
        { factor: 'lectora', value: 800, source: 'paes_attempt' },
      ],
    })
    const scores = useScoresStore()

    await scores.load()
    await scores.load()
    expect(get).toHaveBeenCalledTimes(1)
    expect(scores.registeredCount).toBe(2)
    expect(scores.hasAttempt('lectora')).toBe(true)
  })

  it('informa si no puede cargarlos', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('x'))
    const scores = useScoresStore()

    await scores.load()
    expect(scores.error).toBe('No se pudieron cargar tus puntajes.')
  })

  it.each([
    [1200, 1000],
    [50, 100],
    [700.6, 701],
  ])('guarda %s como %s', async (input, saved) => {
    const put = vi.spyOn(api, 'put').mockResolvedValue({})
    const scores = useScoresStore()

    await scores.set('nem', input)
    expect(scores.values.nem).toBe(saved)
    expect(put).toHaveBeenCalledWith('/scores/nem', { value: saved })
  })

  it('restaura el valor anterior si no se puede guardar o borrar', async () => {
    vi.spyOn(api, 'put').mockRejectedValue(new Error('x'))
    vi.spyOn(api, 'delete').mockRejectedValue(new Error('x'))
    const scores = useScoresStore()
    scores.applyAttempt('lectora', 650)

    await scores.set('lectora', 900)
    expect(scores.values.lectora).toBe(650)
    expect(scores.error).toBe('No se pudo guardar el puntaje.')

    await scores.remove('lectora')
    expect(scores.values.lectora).toBe(650)
    expect(scores.hasAttempt('lectora')).toBe(true)
    expect(scores.error).toBe('No se pudo eliminar el puntaje.')
  })

  it('borra un puntaje', async () => {
    vi.spyOn(api, 'delete').mockResolvedValue({})
    const scores = useScoresStore()
    scores.applyAttempt('lectora', 650)

    await scores.remove('lectora')
    expect(scores.values.lectora).toBeNull()
  })
})
