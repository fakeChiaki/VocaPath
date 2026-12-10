// E2E-02: un estudiante con sesión ingresa sus puntajes y simula su postulación a una carrera.
describe('E2E-02 Ingresar puntajes y simular la postulación', () => {
  const student = { name: 'Postulante E2E', email: 'postulante.e2e@vocapath.test', password: 'Clave1234' }

  const scores: [RegExp, string][] = [
    [/^NEM$/, '700'],
    [/^Ranking$/, '720'],
    [/^Comp\. Lectora$/, '650'],
    [/^Comp\. Matemática$/, '760'],
  ]

  beforeEach(() => {
    cy.task('db:reset')
    cy.task('db:seedCatalog')
    cy.createUser(student)
    cy.login(student)
  })

  it('calcula el ponderado con los puntajes guardados y lo compara con el corte', () => {
    cy.intercept('PUT', '**/scores/*').as('saveScore')

    cy.get('nav').contains('a', 'Mis Puntajes').click()
    cy.contains('0 de 7 registrados').should('be.visible')
    for (const [label, value] of scores) {
      cy.contains('span', label).parent().parent().find('input').type(value).blur()
      cy.wait('@saveScore').its('response.statusCode').should('eq', 200)
    }
    cy.contains('4 de 7 registrados').should('be.visible')

    cy.task('db:scores', student.email).should('deep.equal', [
      { factor: 'lectora', value: 650, source: 'manual' },
      { factor: 'matematica', value: 760, source: 'manual' },
      { factor: 'nem', value: 700, source: 'manual' },
      { factor: 'ranking', value: 720, source: 'manual' },
    ])

    cy.get('nav').contains('a', 'Simulador').click()
    cy.get('#sim-career').select('Ingeniería Civil Informática · UFRO')

    // 700*0,20 + 720*0,20 + 650*0,25 + 760*0,35 = 712,5; corte 705,4
    cy.contains('¡Alcanzas el puntaje de corte!').should('be.visible')
    cy.contains('Tu puntaje ponderado').next().should('have.text', '712.5')
    cy.contains('Puntaje de corte').next().should('have.text', '705.4')
    cy.contains('Diferencia').next().should('have.text', '+7.1')
  })
})
