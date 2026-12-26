// The build embeds all dictionaries to keep offline use independent of fetch.
const messages = LOCALE_DATA
const languageKey = 'webvail.language'
let locale = 'en'

function browserLocale(preferences) {
  for (const tag of preferences) {
    const base = tag.toLowerCase().split(/[-_]/)[0]
    if (base === 'zh') return 'zh-Hans'
    if (base === 'en' || base === 'ja') return base
  }
  return 'en'
}

function t(key, n) {
  const text = messages[locale][key] ?? messages.en[key]
  return n === undefined ? text : text.replace('{n}', String(n))
}

function initLanguage(refresh) {
  const select = $('language')
  try {
    const saved = localStorage.getItem(languageKey)
    if (Object.hasOwn(messages, saved)) select.value = saved
  } catch {
    /* Storage may be disabled. */
  }

  function apply() {
    locale =
      select.value === 'auto'
        ? browserLocale(
            navigator.languages?.length ? navigator.languages : [navigator.language || 'en'],
          )
        : select.value
    document.documentElement.lang = locale
    document.title = 'webvail · ' + t('decoder')
    document.querySelector('meta[name=description]').content = t('description')
    for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t)
    for (const [key, attr] of Object.entries({
      label: 'aria-label',
      title: 'title',
      placeholder: 'placeholder',
    })) {
      for (const el of document.querySelectorAll('[data-' + key + ']'))
        el.setAttribute(attr, t(el.dataset[key]))
    }
    for (const el of document.querySelectorAll('option[data-input]'))
      el.textContent = t('inputNumber', el.dataset.input)
  }
  apply()
  select.onchange = () => {
    try {
      if (select.value === 'auto') localStorage.removeItem(languageKey)
      else localStorage.setItem(languageKey, select.value)
    } catch {
      /* The current page can still switch languages. */
    }
    apply()
    refresh()
  }
  window.addEventListener('languagechange', () => {
    if (select.value === 'auto') {
      apply()
      refresh()
    }
  })
}
