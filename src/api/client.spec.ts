import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiError } from '@/test/helpers'
import { api, errorMessage, refreshAccessToken } from './client'
import { getAccessToken, hasSessionHint, setAccessToken, setSessionExpiredHandler, setSessionHint } from './session'

/** Servidor falso: responde 401 mientras el token no sea `fresh`. */
function fakeServer() {
  const seen: (string | undefined)[] = []
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const auth = config.headers.Authorization as string | undefined
    seen.push(auth)
    if (auth !== 'Bearer fresh') throw apiError(401, 'Token vencido', config)
    return { data: 'ok', status: 200, statusText: 'OK', headers: {}, config }
  }
  return seen
}

const refreshReturns = (token: string) => vi.spyOn(axios, 'post').mockResolvedValue({ data: { accessToken: token } })

beforeEach(() => {
  setAccessToken(null)
  localStorage.clear()
})

describe('sesión en el navegador', () => {
  it('recuerda que hubo sesión sin guardar el token', () => {
    setSessionHint(true)
    expect(hasSessionHint()).toBe(true)
    setSessionHint(false)
    expect(hasSessionHint()).toBe(false)
  })
})

describe('cliente de la API', () => {
  it('envía el token de acceso en cada petición', async () => {
    const seen = fakeServer()
    setAccessToken('fresh')

    await expect(api.get('/scores')).resolves.toMatchObject({ data: 'ok' })
    expect(seen).toEqual(['Bearer fresh'])
  })

  it('ante un 401 renueva el token y repite la petición una vez', async () => {
    const seen = fakeServer()
    setAccessToken('stale')
    const refresh = refreshReturns('fresh')

    await expect(api.get('/scores')).resolves.toMatchObject({ data: 'ok' })
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(seen).toEqual(['Bearer stale', 'Bearer fresh'])
  })

  it('no repite indefinidamente si el token nuevo tampoco sirve', async () => {
    const seen = fakeServer()
    refreshReturns('otro')

    await expect(api.get('/scores')).rejects.toBeInstanceOf(AxiosError)
    expect(seen).toHaveLength(2)
  })

  it('avisa que la sesión venció si no puede renovarla', async () => {
    fakeServer()
    setAccessToken('stale')
    const expired = vi.fn()
    setSessionExpiredHandler(expired)
    vi.spyOn(axios, 'post').mockRejectedValue(apiError(500))

    await expect(api.get('/scores')).rejects.toBeInstanceOf(AxiosError)
    expect(expired).toHaveBeenCalledOnce()
    expect(getAccessToken()).toBeNull()
  })

  it.each([
    ['las rutas de autenticación', '/auth/login', 401],
    ['otros errores', '/scores', 500],
  ])('no intenta renovar en %s', async (_caso, url, status) => {
    api.defaults.adapter = async (config: AxiosRequestConfig) => {
      throw apiError(status, undefined, config as InternalAxiosRequestConfig)
    }
    const refresh = refreshReturns('fresh')

    await expect(api.get(url)).rejects.toBeInstanceOf(AxiosError)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('reintenta la renovación si otra pestaña rotó la cookie', async () => {
    const refresh = vi
      .spyOn(axios, 'post')
      .mockRejectedValueOnce(apiError(401))
      .mockResolvedValueOnce({ data: { accessToken: 'fresh' } })

    await expect(refreshAccessToken()).resolves.toBe('fresh')
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('comparte una sola renovación entre llamadas simultáneas', async () => {
    const refresh = refreshReturns('fresh')

    await Promise.all([refreshAccessToken(false), refreshAccessToken(false)])
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})

describe('errorMessage', () => {
  it('muestra el mensaje de la API, también cuando es una lista', () => {
    expect(errorMessage(apiError(400, 'Correo en uso'))).toBe('Correo en uso')
    expect(errorMessage(apiError(400, ['Falta el nombre', 'Correo inválido']))).toBe('Falta el nombre. Correo inválido')
  })

  it('usa el texto alternativo si no hay mensaje o no es un error de la API', () => {
    expect(errorMessage(apiError(500), 'alternativo')).toBe('alternativo')
    expect(errorMessage(new Error('x'), 'alternativo')).toBe('alternativo')
    expect(errorMessage(new Error('x'))).toBe('Ocurrió un error. Intenta de nuevo.')
  })

  it('distingue la falta de conexión', () => {
    expect(errorMessage(new AxiosError('sin red'))).toBe('No se pudo conectar con el servidor.')
  })
})
