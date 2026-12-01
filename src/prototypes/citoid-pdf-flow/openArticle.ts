/**
 * Which article the prototype shows: the fixed excerpt (no `?title=`), or a
 * live Wikipedia article (`?title=`). Opening one stays on this prototype's
 * page, so the design panel and its set-up stay too (ProtoWiki's search would
 * otherwise go to its general article page).
 */
import { useRoute, useRouter } from 'vue-router'

export function useOpenArticle() {
  const router = useRouter()
  const route = useRoute()
  /** Open a live article by title, or the fixed excerpt with null. */
  return function openArticle(title: string | null | undefined) {
    const query = { ...route.query }
    const trimmed = title?.trim()
    if (trimmed) query.title = trimmed
    else delete query.title
    // One-off: don't go to a change again on the next article.
    delete query.show
    void router.push({ path: route.path, query })
  }
}
