describe('E2E-09 Comparar dos carreras (UC10)', () => {
  const student = { name: 'Comparador E2E', email: 'comparador.e2e@vocapath.test', password: 'Clave1234' }

  beforeEach(() => {
    cy.task('db:reset')
    cy.task('db:seedCatalog')
    cy.createUser(student)
    cy.login(student)
  })

  it('pone las dos carreras lado a lado con la diferencia de corte', () => {
    cy.step('Paso 1: Abre Comparar')
    cy.get('nav').contains('a', 'Comparar').click()
    cy.contains('0 / 2 seleccionadas').should('be.visible')

    cy.step('Paso 2: Elige Medicina e Ingeniería Civil Informática')
    cy.contains('button', 'Medicina').click()
    cy.contains('button', 'Ingeniería Civil Informática').click()
    cy.contains('2 / 2 seleccionadas').should('be.visible')

    cy.step('Paso 3: Revisa la comparación')
    cy.contains('Puntaje de corte').prev().should('have.text', '882.3')
    cy.contains('Puntaje de corte').next().should('have.text', '705.4')
    cy.contains('Diferencia de corte').prev().should('have.text', '+176.9')
    cy.contains('Diferencia de corte').next().should('have.text', '-176.9')

    cy.step('Paso 4: Limpia la selección')
    cy.contains('button', 'Limpiar').click()
    cy.contains('Selecciona 2 carreras para comparar').should('be.visible')
    cy.step('Fin del escenario E2E-09')
  })
})
