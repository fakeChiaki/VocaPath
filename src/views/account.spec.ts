import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { useScoresStore } from '@/stores/scores'
import { apiError, mountAt } from '@/test/helpers'
import LoginView from './LoginView.vue'
import RegisterView from './RegisterView.vue'
import ScoresView from './ScoresView.vue'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

const session = { data: { accessToken: 'abc', user: { id: 'u1', email: 'ana@test.com' } } }

async function login(path: string) {
  const mounted = await mountAt(LoginView, path)
  await mounted.wrapper.get('#login-email').setValue(' ana@test.com ')
  await mounted.wrapper.get('#login-password').setValue('clave1234')
  await mounted.wrapper.get('form').trigger('submit')
  await flushPromises()
  return mounted
}

describe('LoginView', () => {
  it.each([
    ['/login', '/'],
    ['/login?redirect=/puntajes', '/puntajes'],
    ['/login?redirect=//otro-sitio.com', '/'],
    ['/login?redirect=https://otro-sitio.com', '/'],
  ])('desde %s entra a %s', async (from, to) => {
    const post = vi.spyOn(api, 'post').mockResolvedValue(session)

    const { router } = await login(from)

    expect(post).toHaveBeenCalledWith('/auth/login', { email: 'ana@test.com', password: 'clave1234' })
    expect(router.currentRoute.value.fullPath).toBe(to)
  })

  it('muestra el error de credenciales', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(apiError(401, 'Credenciales inválidas'))

    const { wrapper } = await login('/login')

    expect(wrapper.get('[role="alert"]').text()).toBe('Credenciales inválidas')
  })

  it('confirma que la cuenta se acaba de crear', async () => {
    const { wrapper } = await mountAt(LoginView, '/login?registered=1')

    expect(wrapper.text()).toContain('Cuenta creada')
  })
})

async function register(confirm: string) {
  const mounted = await mountAt(RegisterView, '/registro')
  const values = { '#reg-name': 'Ana', '#reg-email': 'ana@test.com', '#reg-password': 'clave1234', '#reg-confirm': confirm }
  for (const [selector, value] of Object.entries(values)) await mounted.wrapper.get(selector).setValue(value)
  await mounted.wrapper.get('form').trigger('submit')
  await flushPromises()
  return mounted
}

describe('RegisterView', () => {
  it('crea la cuenta y lleva a iniciar sesión', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({})

    const { router } = await register('clave1234')

    expect(post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({ email: 'ana@test.com' }))
    expect(router.currentRoute.value.fullPath).toBe('/login?registered=1')
  })

  it('no envía si las contraseñas no coinciden', async () => {
    const post = vi.spyOn(api, 'post')

    const { wrapper } = await register('otra1234')

    expect(post).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Las contraseñas no coinciden.')
  })

  it('muestra el error de la API', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(apiError(409, 'El correo ya está registrado'))

    const { wrapper } = await register('clave1234')

    expect(wrapper.text()).toContain('El correo ya está registrado')
  })
})

describe('ScoresView', () => {
  it('guarda, borra y rechaza puntajes fuera de rango', async () => {
    const put = vi.spyOn(api, 'put').mockResolvedValue({})
    const remove = vi.spyOn(api, 'delete').mockResolvedValue({})
    const { wrapper } = await mountAt(ScoresView, '/puntajes')
    const input = wrapper.get<HTMLInputElement>('#score-nem')

    await input.setValue('700')
    expect(put).toHaveBeenCalledWith('/scores/nem', { value: 700 })

    await input.setValue('2000')
    expect(useScoresStore().error).toBe('El puntaje debe estar entre 100 y 1000.')
    expect(input.element.value).toBe('700')

    await input.setValue('')
    expect(remove).toHaveBeenCalledWith('/scores/nem')
    await input.setValue('')
    expect(remove).toHaveBeenCalledTimes(1)
  })

  it('ofrece revisar la prueba rendida y borrar su puntaje', async () => {
    const remove = vi.spyOn(api, 'delete').mockResolvedValue({})
    useScoresStore().applyAttempt('lectora', 800)
    const { wrapper } = await mountAt(ScoresView, '/puntajes')

    expect(wrapper.text()).toContain('1 de 7 registrados')
    expect(wrapper.text()).toContain('Revisar respuestas')
    await wrapper.get('button[aria-label="Borrar puntaje de Comp. Lectora"]').trigger('click')

    expect(remove).toHaveBeenCalledWith('/scores/lectora')
  })
})
