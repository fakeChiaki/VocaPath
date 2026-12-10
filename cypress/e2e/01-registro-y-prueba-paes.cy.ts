// E2E-01: un estudiante nuevo crea su cuenta, inicia sesión y rinde la prueba tipo PAES de Comprensión Lectora.
// Usa el banco de preguntas real que carga `pnpm run db:seed` en el backend.
describe('E2E-01 Crear cuenta y rendir la prueba tipo PAES', () => {
  const student = { name: 'Estudiante E2E', email: 'estudiante.e2e@vocapath.test', password: 'Clave1234' }

  // 3 respuestas correctas y 1 incorrecta (la última).
  const answers: [string, string][] = [
    ['¿Cuál es la función del conector "no obstante"?', 'Expresar contraste'],
    ['Un texto argumentativo busca principalmente:', 'Convencer al lector'],
    ['La idea principal de un párrafo suele estar en:', 'La oración temática'],
    ['"Sinónimo" significa palabra de significado:', 'Opuesto'],
  ]

  beforeEach(() => {
    cy.task('db:reset')
  })

  it('el puntaje queda guardado en la cuenta y se ve en Mis puntajes', () => {
    cy.visit('/registro')
    cy.get('#reg-name').type(student.name)
    cy.get('#reg-email').type(student.email)
    cy.get('#reg-password').type(student.password)
    cy.get('#reg-confirm').type(student.password)
    cy.contains('button', 'Crear cuenta').click()

    cy.location('pathname').should('eq', '/login')
    cy.contains('Cuenta creada. Ya puedes iniciar sesión.').should('be.visible')
    cy.task('db:findUser', student.email).should((user: any) => {
      expect(user.name).to.eq(student.name)
      expect(user.password_hash).to.match(/^\$2[aby]\$/)
    })

    cy.login(student)

    cy.get('nav').contains('a', 'Prueba PAES').click()
    cy.get('a[href="/prueba-paes/lectora"]').click()
    cy.contains('0 de 4 respondidas').should('be.visible')

    for (const [question, option] of answers) {
      cy.contains(question).parent().contains('button', option).click()
    }
    cy.contains('4 de 4 respondidas').should('be.visible')
    cy.contains('button', 'Finalizar y ver resultados').click()

    // 450 + 3/4 * 550 = 862,5 -> 863
    cy.contains('Respuestas correctas: 3 / 4').should('be.visible')
    cy.contains('Puntaje: 863').should('be.visible')

    cy.task('db:attempts', student.email).should('deep.equal', [
      { subject: 'lectora', score: 863, correct_count: 3, total_count: 4 },
    ])
    cy.task('db:scores', student.email).should('deep.equal', [{ factor: 'lectora', value: 863, source: 'paes_attempt' }])

    cy.get('nav').contains('a', 'Mis Puntajes').click()
    cy.contains('span', /^Comp\. Lectora$/).parent().parent().find('input').should('have.value', '863')
    cy.contains('Revisar respuestas correctas e incorrectas').should('be.visible')
  })
})
