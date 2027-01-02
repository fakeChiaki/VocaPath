import { defineConfig } from 'cypress'
import postgres from 'postgres'

// Base de datos propia para los E2E: el backend se levanta apuntando a ella (ver README).
const DATABASE_URL = process.env.E2E_DATABASE_URL ?? 'postgresql://vocapath:vocapath@localhost:5432/vocapath_e2e'

function openDb() {
  if (!DATABASE_URL.split('?')[0]!.endsWith('_e2e')) {
    throw new Error(`E2E_DATABASE_URL debe apuntar a una base *_e2e, no a ${DATABASE_URL}`)
  }
  return postgres(DATABASE_URL, { max: 1, onnotice: () => {} })
}

async function withDb<T>(fn: (sql: postgres.Sql) => Promise<T>): Promise<T> {
  const sql = openDb()
  try {
    return await fn(sql)
  } finally {
    await sql.end()
  }
}

const NO_WEIGHTS = { nem: 0, ranking: 0, lectora: 0, matematica: 0, matematica2: 0, historia: 0, ciencias: 0 }

export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:5173',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    video: true,
    viewportWidth: 1280,
    viewportHeight: 800,
    setupNodeEvents(on) {
      on('task', {
        // Deja la base sin usuarios ni catálogo. Conserva el banco de preguntas cargado con `pnpm run db:seed`.
        'db:reset': () => withDb((sql) => sql`truncate users, universities, paes_dates restart identity cascade`.then(() => null)),

        // Catálogo mínimo para el simulador (en desarrollo lo carga el scraper).
        'db:seedCatalog': () =>
          withDb(async (sql) => {
            const universities = [
              { name: 'UFRO', fullName: 'Universidad de La Frontera', color: '#2563eb', url: 'https://www.ufro.cl' },
              { name: 'UCT', fullName: 'Universidad Católica de Temuco', color: '#dc2626', url: 'https://www.uct.cl' },
            ]
            const ids: Record<string, string> = {}
            for (const u of universities) {
              const [row] = await sql`
                insert into universities (name, full_name, city, color, website_url)
                values (${u.name}, ${u.fullName}, 'Temuco', ${u.color}, ${u.url})
                returning id`
              ids[u.name] = row!.id
            }
            const careers = [
              { university: 'UFRO', name: 'Ingeniería Civil Informática', code: '10001', area: 'ingenieria', cutoff: 705.4, weights: { nem: 20, ranking: 20, lectora: 25, matematica: 35 } },
              { university: 'UFRO', name: 'Medicina', code: '10002', area: 'salud', cutoff: 882.3, weights: { nem: 10, ranking: 30, lectora: 15, matematica: 25, ciencias: 20 } },
              { university: 'UCT', name: 'Ingeniería Comercial', code: '20001', area: 'negocios', cutoff: 650, weights: { nem: 20, ranking: 30, lectora: 25, matematica: 25 } },
              { university: 'UCT', name: 'Psicología', code: '20002', area: 'social', cutoff: null, weights: { nem: 20, ranking: 30, lectora: 30, matematica: 20 } },
            ]
            for (const c of careers) {
              await sql`
                insert into careers (university_id, external_code, name, area_code, vacantes, cutoff_score, weights, source_url)
                values (${ids[c.university]!}, ${c.code}, ${c.name}, ${c.area}, 50, ${c.cutoff}, ${sql.json({ ...NO_WEIGHTS, ...c.weights })}, 'https://example.test')`
            }
            return null
          }),

        'db:seedPaesDates': () =>
          withDb(async (sql) => {
            const dates = [
              { title: 'Publicación de puntajes', phase: 'Resultados', startsIn: 90 },
              { title: 'Inicio inscripción PAES', phase: 'Inscripción', startsIn: -30 },
              { title: 'Comp. Lectora', phase: 'Rendición', startsIn: 10 },
            ]
            for (const d of dates) {
              await sql`
                insert into paes_dates (phase, title, date_start, date_end, date_label, status, icon, source_url)
                values (${d.phase}, ${d.title}, current_date + ${d.startsIn}::int, current_date + ${d.startsIn}::int,
                        to_char(current_date + ${d.startsIn}::int, 'DD-MM-YYYY'), 'Programado', '-', 'https://example.test')`
            }
            return null
          }),

        'db:favorites': (email: string) =>
          withDb((sql) =>
            sql`select c.name from user_favorites f join users u on u.id = f.user_id join careers c on c.id = f.career_id
                where u.email = ${email} order by c.name`.then((rows) => rows.map((r) => r.name)),
          ),

        'db:vocationalAttempts': (email: string) =>
          withDb((sql) =>
            sql`select a.affinity from vocational_attempts a join users u on u.id = a.user_id
                where u.email = ${email}`.then((rows) => rows.map((r) => r.affinity)),
          ),

        // Consultas para verificar en la base el efecto de cada flujo.
        'db:findUser': (email: string) =>
          withDb(async (sql) => {
            const [user] = await sql`select id, name, email, password_hash from users where email = ${email}`
            return user ?? null
          }),

        'db:countUsers': () => withDb(async (sql) => Number((await sql`select count(*) from users`)[0]!.count)),

        'db:scores': (email: string) =>
          withDb((sql) =>
            sql`select s.factor, s.value::float as value, s.source
                from user_scores s join users u on u.id = s.user_id
                where u.email = ${email} order by s.factor`.then((rows) => [...rows]),
          ),

        'db:attempts': (email: string) =>
          withDb((sql) =>
            sql`select a.subject, a.score::float as score, a.correct_count, a.total_count
                from paes_attempts a join users u on u.id = a.user_id
                where u.email = ${email}`.then((rows) => [...rows]),
          ),
      })
    },
  },
})
