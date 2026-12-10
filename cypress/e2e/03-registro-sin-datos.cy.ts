// E2E-03: intentar crear una cuenta sin los datos mínimos no crea ningún usuario.
describe('E2E-03 Intentar registrarse sin datos mínimos', () => {
  beforeEach(() => {
    cy.task('db:reset')
  })

  it('el formulario vacío no se envía', () => {
    cy.intercept('POST', '**/auth/register').as('register')

    cy.step('Paso 1: Abre el formulario de registro')
    cy.visit('/registro')

    cy.step('Paso 2: Presiona Crear cuenta con el formulario vacío')
    cy.contains('button', 'Crear cuenta').click()

    cy.step('Paso 3: Sigue en el registro y no se envió nada')
    cy.location('pathname').should('eq', '/registro')
    cy.get('#reg-name').then(($input) => {
      expect(($input[0] as HTMLInputElement).validity.valueMissing).to.eq(true)
    })
    cy.get('@register.all').should('have.length', 0)
    cy.task('db:countUsers').should('eq', 0)
    cy.step('Fin del caso por la pantalla')
  })

  it('la API responde 400 a un registro incompleto', () => {
    cy.step('Paso 1: Envía a la API un registro solo con el correo')
    cy.request({
      method: 'POST',
      url: 'http://localhost:3000/auth/register',
      body: { email: 'incompleto.e2e@vocapath.test' },
      failOnStatusCode: false,
    }).then((response) => {
      expect(response.status).to.eq(400)
      expect(response.body.message).to.be.an('array').and.not.be.empty
    })

    cy.step('Paso 2: No se creó ningún usuario')
    cy.task('db:countUsers').should('eq', 0)
    cy.step('Fin del escenario E2E-03')
  })
})
