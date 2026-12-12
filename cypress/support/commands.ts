const API_URL = 'http://localhost:3000'

// Ritmo de las pruebas para que el video se pueda seguir: tiempo entre pasos y entre teclas.
const STEP_PAUSE = 1500
const TYPING_DELAY = 150

export interface TestUser {
  name: string
  email: string
  password: string
}

declare global {
  namespace Cypress {
    interface Chainable {
      createUser(user: TestUser): Chainable<void>
      login(user: TestUser): Chainable<void>
      step(description: string): Chainable<void>
    }
  }
}

// Prepara un usuario de pruebas con la API pública de registro.
Cypress.Commands.add('createUser', (user: TestUser) => {
  cy.request('POST', `${API_URL}/auth/register`, { ...user, confirmPassword: user.password })
    .its('status')
    .should('eq', 201)
})

// Inicia sesión por la pantalla de login, como lo haría el estudiante.
Cypress.Commands.add('login', (user: TestUser) => {
  cy.visit('/login')
  cy.get('#login-email').type(user.email, { delay: TYPING_DELAY })
  cy.get('#login-password').type(user.password, { delay: TYPING_DELAY, log: false })
  cy.contains('button', 'Iniciar sesión').click()
  cy.contains('button', 'Cerrar sesión').should('be.visible')
})

// Marca un paso del escenario en el panel de comandos y deja una pausa antes de seguir.
Cypress.Commands.add('step', (description: string) => {
  cy.log(description)
  cy.wait(STEP_PAUSE, { log: false })
})
