let accessToken: string | null = null
let onSessionExpired: (() => void) | null = null

export const getAccessToken = () => accessToken

// La cookie de refresh es httpOnly y no se puede leer: este indicador evita pedir la renovación a quien nunca inició sesión.
const SESSION_HINT = 'vp_session'
export const hasSessionHint = () => localStorage.getItem(SESSION_HINT) === '1'
export function setSessionHint(active: boolean) {
  if (active) localStorage.setItem(SESSION_HINT, '1')
  else localStorage.removeItem(SESSION_HINT)
}

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler
}

export function notifySessionExpired() {
  onSessionExpired?.()
}
