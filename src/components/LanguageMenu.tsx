import Icon from './Icon'

/** The languages the site is written in, each at its own address. */
const languages = [{ code: 'en', name: 'English', href: '/' }]

/** A drop-down of the languages. It stays away while there is only one. */
export default function LanguageMenu() {
  if (languages.length < 2) return null
  const now = document.documentElement.lang
  return (
    <>
      <button type="button" className="press lgb" popoverTarget="languages" aria-label={`Language: ${languages.find(({ code }) => code === now)?.name}`}>
        <span className="vis"><Icon name="globe" size={20} weight={1.6} /><span>{now.toUpperCase()}</span></span>
      </button>
      <nav id="languages" popover="auto" className="langs" aria-label="Language">
        {languages.map(({ code, name, href }) => (
          <a key={code} href={href} hrefLang={code} lang={code} aria-current={code === now ? 'true' : undefined}>{name}</a>
        ))}
      </nav>
    </>
  )
}
