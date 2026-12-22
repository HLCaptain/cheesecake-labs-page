import type { Brand } from '../brand'
import Contact from './Contact'
import Features from './Features'
import Footer from './Footer'
import Hero from './Hero'
import NavBar from './NavBar'
import Steps from './Steps'
import type { ThemeProps } from './ThemeToggle'
import Why from './Why'

export default function BrandPage({ brand, ...themeProps }: { brand: Brand } & ThemeProps) {
  return (
    <div data-brand={brand.id}>
      <NavBar brand={brand} {...themeProps} />
      <main>
        <Hero {...brand.hero} />
        <Features {...brand.features} />
        <Steps {...brand.steps} />
        <Why {...brand.why} />
        <Contact {...brand.contact} />
      </main>
      <Footer brand={brand} />
    </div>
  )
}
