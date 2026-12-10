// E2E-03: intentar crear una cuenta sin los datos mínimos no crea ningún usuario.
describe('E2E-03 Intentar registrarse sin datos mínimos', () => {
  beforeEach(() => {
    cy.task('db:reset')
  })

  it('el formulario vacío no se envía', () => {
    cy.intercept('POST', '**/auth/register').as('register')

    cy.visit('/registro')
    cy.contains('button', 'Crear cuenta').click()

    cy.location('pathname').should('eq', '/registro')
    cy.get('#reg-name').then(($input) => {
      expect(($input[0] as HTMLInputElement).validity.valueMissing).to.eq(true)
    })
    cy.get('@register.all').should('have.length', 0)
    cy.task('db:countUsers').should('eq', 0)
  })

  it('la API responde 400 a un registro incompleto', () => {
    cy.request({
      method: 'POST',
      url: 'http://localhost:3000/auth/register',
      body: { email: 'incompleto.e2e@vocapath.test' },
      failOnStatusCode: false,
    }).then((response) => {
      expect(response.status).to.eq(400)
      expect(response.body.message).to.be.an('array').and.not.be.empty
    })
    cy.task('db:countUsers').should('eq', 0)
  })
})
