import type { Career } from '@/types/api'

/** Carrera mínima para las pruebas de componentes; se ajusta con `partial`. */
export function buildCareer(partial: Partial<Career>): Career {
  return {
    id: 'c1',
    name: 'Carrera',
    title: null,
    degree: null,
    duration: null,
    regimen: null,
    externalCode: null,
    vacantes: 50,
    firstSelectedScore: null,
    cutoffScore: null,
    profile: null,
    curriculumUrl: null,
    weights: { nem: 20, ranking: 30, lectora: 20, matematica: 30, matematica2: 0, historia: 0, ciencias: 0 },
    areaCode: null,
    areaLabel: null,
    universityId: 'u1',
    universityName: 'UFRO',
    universityFullName: 'Universidad de La Frontera',
    universityCity: 'Temuco',
    universityColor: '#2563eb',
    ...partial,
  }
}
