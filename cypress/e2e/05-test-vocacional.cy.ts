describe('E2E-05 Realizar el test vocacional (UC04)', () => {
  const student = { name: 'Vocacional E2E', email: 'vocacional.e2e@vocapath.test', password: 'Clave1234' }

  const answers: [string, string][] = [
    ['¿Qué actividad disfrutas más en tu tiempo libre?', 'Resolver problemas de lógica o programar'],
    ['¿En qué asignatura te va mejor?', 'Matemática'],
    ['¿Qué tipo de impacto te gustaría tener?', 'Mejorar la salud de las personas'],
    ['¿Cómo prefieres trabajar?', 'Con tecnología y datos'],
    ['¿Qué frase te representa más?', 'Quiero entender cómo funciona todo'],
  ]

  beforeEach(() => {
    cy.task('db:reset')
    cy.task('db:seedCatalog')
    cy.createUser(student)
    cy.login(student)
  })

  it('recomienda las carreras del área con mayor afinidad y guarda el intento', () => {
    cy.step('Paso 1: Abre el Test Vocacional')
    cy.get('nav').contains('a', 'Test Vocacional').click()

    cy.step('Paso 2: Responde las 5 preguntas')
    answers.forEach(([question, option], i) => {
      cy.contains(`${i + 1} / 5`).should('be.visible')
      cy.contains('h2', question).should('be.visible')
      cy.contains('button', option).click()
      cy.contains('button', i === answers.length - 1 ? 'Ver resultados' : 'Siguiente').click()
      cy.wait(600, { log: false })
    })

    cy.step('Paso 3: Revisa las carreras recomendadas')
    cy.contains('Tus carreras recomendadas').should('be.visible')
    cy.contains('strong', 'Ingeniería y Tecnología').should('be.visible')
    cy.contains('a', 'Ingeniería Civil Informática').should('be.visible')
    cy.contains('a', 'Medicina').should('not.exist')

    cy.step('Paso 4: El backend guardó el intento')
    cy.task('db:vocationalAttempts', student.email).should('deep.equal', [{ ingenieria: 4, salud: 1 }])
    cy.step('Fin del escenario E2E-05')
  })
})
