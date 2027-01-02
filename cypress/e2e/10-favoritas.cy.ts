describe('E2E-10 Gestionar carreras favoritas (UC11)', () => {
  const student = { name: 'Favoritas E2E', email: 'favoritas.e2e@vocapath.test', password: 'Clave1234' }
  const counter = 'nav a[href="/favoritas"]'

  beforeEach(() => {
    cy.task('db:reset')
    cy.task('db:seedCatalog')
    cy.createUser(student)
    cy.login(student)
  })

  it('agrega una favorita, la conserva al recargar y la quita', () => {
    cy.step('Paso 1: Marca Medicina desde el catálogo')
    cy.get('nav').contains('a', 'Carreras').click()
    cy.contains('div', /^Medicina$/).parent().find('button[aria-label="Agregar a favoritas"]').click()
    cy.get(counter).should('contain', '1')
    cy.task('db:favorites', student.email).should('deep.equal', ['Medicina'])

    cy.step('Paso 2: Recarga la página y abre Mis favoritas')
    cy.reload()
    cy.get(counter).should('contain', '1').click()
    cy.contains('Medicina').should('be.visible')

    cy.step('Paso 3: La quita')
    cy.get('button[aria-label="Quitar de favoritas"]').click()
    cy.contains('Aún no tienes favoritas').should('be.visible')
    cy.task('db:favorites', student.email).should('deep.equal', [])
    cy.step('Fin del escenario E2E-10')
  })
})
