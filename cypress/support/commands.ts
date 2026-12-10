const API_URL = 'http://localhost:3000'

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
  cy.get('#login-email').type(user.email)
  cy.get('#login-password').type(user.password, { log: false })
  cy.contains('button', 'Iniciar sesión').click()
  cy.contains('button', 'Cerrar sesión').should('be.visible')
})
