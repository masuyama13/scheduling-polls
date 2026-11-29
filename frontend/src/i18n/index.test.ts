import { afterEach, describe, expect, it } from 'vitest'
import axios from 'axios'
import i18n, { getActiveIntlLocale } from './index'
import { getInitialLanguage, LANGUAGES } from './languages'

describe('internationalization setup', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('uses English as the fallback language', () => {
    expect(i18n.t('headerSubtitle', { ns: 'common', lng: 'fr' })).toBe('Schedule across time zones')
  })

  it('uses the browser language when no language preference is saved', () => {
    const language = getInitialLanguage(undefined, 'ja-JP')

    expect(language).toBe('ja')
    expect(LANGUAGES[language].defaultTimeFormat).toBe('24-hour')
    expect(getInitialLanguage('en', 'ja-JP')).toBe('en')
    expect(getInitialLanguage(undefined, 'fr-FR')).toBe('en')
  })

  it('resolves the active language to its date formatting locale', async () => {
    await i18n.changeLanguage('ja')

    expect(getActiveIntlLocale()).toBe('ja-JP')
    expect(document.documentElement).toHaveAttribute('lang', 'ja')
    expect(axios.defaults.headers.common['Accept-Language']).toBe('ja')
  })
})
