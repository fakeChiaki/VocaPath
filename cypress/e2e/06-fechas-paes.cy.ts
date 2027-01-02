describe('E2E-06 Consultar las fechas PAES (UC07)', () => {
  const student = { name: 'Fechas E2E', email: 'fechas.e2e@vocapath.test', password: 'Clave1234' }

  beforeEach(() => {
    cy.task('db:reset')
    cy.task('db:seedPaesDates')
    cy.createUser(student)
    cy.login(student)
  })

  it('muestra las fechas en orden y con el estado que corresponde a hoy', () => {
    const expected = [
      ['Inicio inscripción PAES', 'Finalizado'],
      ['Comp. Lectora', 'Próximo'],
      ['Publicación de puntajes', 'Programado'],
    ] as const

    cy.step('Paso 1: Abre Fechas PAES')
    cy.get('nav').contains('a', 'Fechas PAES').click()
    cy.contains('h1', 'Fechas importantes de la PAES').should('be.visible')

    cy.step('Paso 2: Revisa el orden y el estado de cada fecha')
    for (const [title, status] of expected) {
      cy.contains(title).parent().should('contain', status)
    }
    cy.get('main').invoke('text').should((text) => {
      const positions = expected.map(([title]) => text.indexOf(title))
      expect(positions).to.deep.eq([...positions].sort((a, b) => a - b))
    })
    cy.step('Fin del escenario E2E-06')
  })
})
