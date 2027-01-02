// E2E-01: un estudiante nuevo crea su cuenta, inicia sesión y rinde la prueba tipo PAES de Comprensión Lectora.
// Usa el banco de preguntas real que carga `pnpm run db:seed` en el backend.
describe('E2E-01 Crear cuenta y rendir la prueba tipo PAES', () => {
  const student = { name: 'Estudiante E2E', email: 'estudiante.e2e@vocapath.test', password: 'Clave1234' }

  // En el orden en que aparecen en la prueba: 1 incorrecta (la primera) y 3 correctas.
  const answers: [string, string][] = [
    ['"Sinónimo" significa palabra de significado:', 'Opuesto'],
    ['La idea principal de un párrafo suele estar en:', 'La oración temática'],
    ['Un texto argumentativo busca principalmente:', 'Convencer al lector'],
    ['¿Cuál es la función del conector "no obstante"?', 'Expresar contraste'],
  ]

  beforeEach(() => {
    cy.task('db:reset')
  })

  it('el puntaje queda guardado en la cuenta y se ve en Mis puntajes', () => {
    cy.step('Paso 1: Abre el formulario de registro')
    cy.visit('/registro')

    cy.step('Paso 2: Completa sus datos y crea la cuenta')
    cy.get('#reg-name').type(student.name, { delay: 150 })
    cy.get('#reg-email').type(student.email, { delay: 150 })
    cy.get('#reg-password').type(student.password, { delay: 150 })
    cy.get('#reg-confirm').type(student.password, { delay: 150 })
    cy.contains('button', 'Crear cuenta').click()

    cy.location('pathname').should('eq', '/login')
    cy.contains('Cuenta creada. Ya puedes iniciar sesión.').should('be.visible')
    cy.task('db:findUser', student.email).should((user: any) => {
      expect(user.name).to.eq(student.name)
      expect(user.password_hash).to.match(/^\$2[aby]\$/)
    })

    cy.step('Paso 3: Inicia sesión con la cuenta nueva')
    cy.login(student)

    cy.step('Paso 4: Abre la prueba tipo PAES de Comprensión Lectora')
    cy.get('nav').contains('a', 'Prueba PAES').click()
    cy.get('a[href="/prueba-paes/lectora"]').click()
    cy.contains('0 de 4 respondidas').should('be.visible')

    cy.step('Paso 5: Responde las 4 preguntas (3 correctas)')
    for (const [question, option] of answers) {
      cy.contains(question).scrollIntoView({ duration: 600, offset: { top: -150, left: 0 } })
      cy.contains(question).parent().contains('button', option).click()
      cy.wait(800, { log: false })
    }
    cy.contains('4 de 4 respondidas').should('be.visible')

    cy.step('Paso 6: Finaliza la prueba y revisa el resultado')
    cy.contains('button', 'Finalizar y ver resultados').scrollIntoView({ duration: 600 }).click()
    cy.scrollTo('top', { duration: 600, ensureScrollable: false })

    // 450 + 3/4 * 550 = 862,5 -> 863
    cy.contains('Respuestas correctas: 3 / 4').should('be.visible')
    cy.contains('Puntaje: 863').should('be.visible')

    cy.step('Paso 7: El backend guardó el intento y el puntaje')
    cy.task('db:attempts', student.email).should('deep.equal', [
      { subject: 'lectora', score: 863, correct_count: 3, total_count: 4 },
    ])
    cy.task('db:scores', student.email).should('deep.equal', [{ factor: 'lectora', value: 863, source: 'paes_attempt' }])

    cy.step('Paso 8: El puntaje aparece en Mis Puntajes')
    cy.get('nav').contains('a', 'Mis Puntajes').click()
    cy.contains('label', /^Comp\. Lectora$/).parent().parent().find('input').should('have.value', '863')
    cy.contains('Revisar respuestas correctas e incorrectas').should('be.visible')
    cy.wait(2000, { log: false })
    cy.step('Fin del escenario E2E-01')
  })
})
