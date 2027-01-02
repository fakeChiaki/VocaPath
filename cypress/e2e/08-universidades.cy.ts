describe('E2E-08 Explorar universidades (UC09)', () => {
  const student = { name: 'Explorador E2E', email: 'explorador.e2e@vocapath.test', password: 'Clave1234' }

  beforeEach(() => {
    cy.task('db:reset')
    cy.task('db:seedCatalog')
    cy.createUser(student)
    cy.login(student)
  })

  it('lista las universidades y muestra solo las carreras de la elegida', () => {
    cy.step('Paso 1: Abre Universidades')
    cy.get('nav').contains('a', 'Universidades').click()
    cy.contains('Universidad de La Frontera').should('be.visible')

    cy.step('Paso 2: Entra a la Universidad Católica de Temuco')
    cy.contains('Universidad Católica de Temuco').parent().should('contain', '2 carreras disponibles').click()
    cy.location('pathname').should('match', /^\/universidades\/.+/)
    cy.contains('Ingeniería Comercial').should('be.visible')
    cy.contains('Medicina').should('not.exist')

    cy.step('Paso 3: Busca dentro de la universidad')
    cy.get('input[aria-label="Buscar carrera"]').type('psico', { delay: 150 })
    cy.contains('Psicología').should('be.visible')
    cy.contains('Ingeniería Comercial').should('not.exist')

    cy.step('Paso 4: Vuelve al listado')
    cy.contains('button', 'Volver a universidades').click()
    cy.location('pathname').should('eq', '/universidades')
    cy.step('Fin del escenario E2E-08')
  })
})
