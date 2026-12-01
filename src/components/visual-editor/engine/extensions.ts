/**
 * Extension points for prototypes built on the Visual Editor template.
 *
 * A prototype provides these from its own folder (`provideVeExtensions` in its
 * page), so proposals never live in the shared editor code. Every option is
 * optional; without them the editor behaves like today's Wikipedia.
 */
import { inject, provide, type Component, type InjectionKey } from 'vue'

import type { CitoidItem } from './citoid'

/** A citation: the template it renders and its parameters, in order. */
export interface CitationValue {
  template: string
  params: [string, string][]
}

/** A Citoid result, as `citoidResultFooter` receives it. */
export interface CitoidResultInfo extends CitationValue {
  /** Rendered citation HTML. */
  html: string
  /** Citoid's `source` field, e.g. `["pdf-mvp"]` for a PDF without metadata. */
  source: string[]
  /** The text the person looked up. */
  query: string
}

export interface VeExtensions {
  /**
   * Mirror of Citoid's `citoidPDFSupport` setting (on for testwiki): asks the
   * Citoid service for PDF results with `pdf-support=true`. Such results carry
   * `source: ["pdf-mvp"]`.
   */
  citoidPdfSupport?: boolean
  /**
   * Answers a Citoid lookup instead of (or before) the service: return items
   * for a query, or call `lookup()` for the real answer. For simulating what
   * the service doesn't do yet, or demo links that must work when it's down.
   */
  citoidLookup?: (query: string, lookup: () => Promise<CitoidItem[]>) => Promise<CitoidItem[]>
  /**
   * Shown under each Citoid result. Props: `result` (`CitoidResultInfo`).
   * Emit `edit` to open the result in the reference form before inserting.
   */
  citoidResultFooter?: Component
  /**
   * Replaces the default citation form. Props: `open`, `mode` ('insert' |
   * 'edit'), `citation` (`CitationValue`), `host`, `pageTitle`, `skin`.
   * Emits `submit` (`CitationValue`) and `cancel`.
   */
  referenceForm?: Component
}

const VE_EXTENSIONS: InjectionKey<VeExtensions> = Symbol('veExtensions')

export function provideVeExtensions(extensions: VeExtensions): void {
  provide(VE_EXTENSIONS, extensions)
}

export function useVeExtensions(): VeExtensions {
  return inject(VE_EXTENSIONS, {})
}

/** The citation kept on an inserted reference marker (`data-ve-citation`). */
export function citationOf(el: Element | null): CitationValue | null {
  const raw = el?.getAttribute('data-ve-citation')
  if (!raw) return null
  try {
    const v = JSON.parse(raw)
    if (typeof v?.template === 'string' && Array.isArray(v?.params)) return v as CitationValue
  } catch {
    /* malformed */
  }
  return null
}
