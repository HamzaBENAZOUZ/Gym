// @vitest-environment happy-dom
// Settings → Language's choices (languageOptions): every pack, or only the one a locked build
// (VITE_FORCE_LANG, lib/default-lang.js FORCED_LANG) is in.
import { describe, expect, it } from 'vitest'
import { languageOptions } from './LanguageChip.jsx'

describe('languageOptions', () => {
  it('offers every language when none is forced', () => {
    expect(languageOptions(null).map(o => o.value)).toContain('fr')
    expect(languageOptions(null).length).toBeGreaterThan(20)
  })
  it('offers only the forced language in a locked build', () => {
    expect(languageOptions('fr').map(o => o.value)).toEqual(['fr'])
  })
})
