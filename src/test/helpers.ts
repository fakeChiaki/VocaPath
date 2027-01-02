import { flushPromises, mount } from '@vue/test-utils'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { getActivePinia } from 'pinia'
import { defineComponent, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

const PATHS = [
  '/', '/login', '/registro', '/fechas', '/carreras', '/carreras/:id', '/universidades', '/universidades/:id',
  '/comparar', '/favoritas', '/puntajes', '/simulador', '/prueba-paes', '/prueba-paes/:subject', '/test-vocacional',
]
const Blank = defineComponent({ render: () => null })

/** Monta un componente en `path` con el pinia activo y un router en memoria. */
export async function mountAt(component: Component, path = '/') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: PATHS.map((p) => ({ path: p, name: p === '/login' ? 'login' : undefined, component: Blank })),
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, { global: { plugins: [getActivePinia()!, router] } })
  await flushPromises()
  return { wrapper, router }
}

/** Error como el que entrega axios cuando la API responde con un estado de fallo. */
export function apiError(status: number, message?: string | string[], config = {} as InternalAxiosRequestConfig) {
  return new AxiosError('fallo', 'ERR_BAD_REQUEST', config, null, {
    status,
    statusText: '',
    headers: {},
    config,
    data: { message },
  })
}
