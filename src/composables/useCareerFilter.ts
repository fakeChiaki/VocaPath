import { computed, ref, type Ref } from 'vue'
import type { Career } from '@/types/api'
import { useCatalogStore } from '@/stores/catalog'

// Sin tildes ni mayúsculas: la oferta DEMRE trae algunos nombres sin acentuar.
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Búsqueda de carreras por nombre, reutilizada en Carreras, Universidad detalle y Comparar. */
export function useCareerFilter(list?: Ref<Career[]>) {
  const catalog = useCatalogStore()
  const search = ref('')

  const filtered = computed(() => {
    const q = fold(search.value.trim())
    const base = list?.value ?? catalog.careers
    return q ? base.filter((c) => fold(c.name).includes(q)) : base
  })

  return { search, filtered }
}
