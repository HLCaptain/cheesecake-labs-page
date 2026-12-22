import type { Brand } from '../brand'
import Contact from './Contact'
import Features from './Features'
import Footer from './Footer'
import Hero from './Hero'
import NavBar from './NavBar'
import Steps from './Steps'
import Why from './Why'

export default function BrandPage({ brand }: { brand: Brand }) {
  return (
    <div data-brand={brand.id}>
      <NavBar brand={brand} />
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
