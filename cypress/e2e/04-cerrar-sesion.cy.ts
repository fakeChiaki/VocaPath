describe('E2E-04 Cerrar sesión (UC03)', () => {
  const student = { name: 'Saliente E2E', email: 'saliente.e2e@vocapath.test', password: 'Clave1234' }

  beforeEach(() => {
    cy.task('db:reset')
    cy.createUser(student)
    cy.login(student)
  })

  it('vuelve al login, protege las pantallas e invalida la sesión en el servidor', () => {
    cy.getCookie('refresh_token').should('exist').then((cookie) => cy.wrap(cookie!.value).as('oldToken'))

    cy.step('Paso 1: Cierra sesión desde la barra de navegación')
    cy.contains('button', 'Cerrar sesión').click()
    cy.location('pathname').should('eq', '/login')
    cy.get('nav').contains('a', 'Crear cuenta').should('be.visible')

    cy.step('Paso 2: Intenta volver a una pantalla privada')
    cy.visit('/puntajes')
    cy.location('pathname').should('eq', '/login')
    cy.location('search').should('contain', 'redirect=')

    cy.step('Paso 3: El token anterior ya no renueva la sesión')
    cy.get<string>('@oldToken').then((token) => {
      cy.request({
        method: 'POST',
        url: 'http://localhost:3000/auth/refresh',
        headers: { Cookie: `refresh_token=${token}` },
        failOnStatusCode: false,
      })
        .its('status')
        .should('eq', 401)
    })
    cy.step('Fin del escenario E2E-04')
  })
})
