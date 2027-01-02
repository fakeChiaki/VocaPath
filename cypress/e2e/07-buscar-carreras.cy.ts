describe('E2E-07 Buscar y revisar carreras (UC08)', () => {
  const student = { name: 'Buscador E2E', email: 'buscador.e2e@vocapath.test', password: 'Clave1234' }
  const searchBox = 'input[aria-label="Buscar carrera"]'

  beforeEach(() => {
    cy.task('db:reset')
    cy.task('db:seedCatalog')
    cy.createUser(student)
    cy.login(student)
  })

  it('filtra por nombre sin exigir tildes y abre la ficha de la carrera', () => {
    cy.step('Paso 1: Abre el catálogo')
    cy.get('nav').contains('a', 'Carreras').click()
    cy.contains('4 carreras encontradas').should('be.visible')

    cy.step('Paso 2: Busca sin tilde')
    cy.get(searchBox).type('psicologia', { delay: 150 })
    cy.contains('1 carreras encontradas').should('be.visible')
    cy.contains('Psicología').should('be.visible')

    cy.step('Paso 3: Busca una carrera que no existe')
    cy.get(searchBox).clear().type('astronautica', { delay: 150 })
    cy.contains('No encontramos carreras con ese nombre.').should('be.visible')

    cy.step('Paso 4: Abre la ficha de Medicina')
    cy.get(searchBox).clear().type('medicina', { delay: 150 })
    cy.contains('Medicina').click()
    cy.location('pathname').should('match', /^\/carreras\/.+/)
    cy.contains('UFRO · Salud').should('be.visible')
    cy.contains('Puntaje último seleccionado (corte)').next().should('have.text', '882.3')
    cy.contains('Ponderaciones de admisión').scrollIntoView({ duration: 600 }).should('be.visible')
    cy.step('Fin del escenario E2E-07')
  })
})
