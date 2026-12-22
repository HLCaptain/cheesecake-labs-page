import type { Brand } from '../brand'
import { Section, SectionHeader, cardClass, iconBoxClass } from './Section'

const delays = ['delay-200', 'delay-300', 'delay-400']

export default function Why({ id, cards, quote, attribution, ...header }: Brand['why']) {
  return (
    <Section id={id}>
      <SectionHeader {...header} />
      <div className={`grid grid-cols-1 gap-6 mb-16 ${cards.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'}`}>
        {cards.map((card, i) => (
          <div key={card.title} className={`animate-on-scroll ${delays[i]} group p-8 ${cardClass} transition-all duration-200`}>
            <div className={`mb-5 ${iconBoxClass}`}>{card.icon}</div>
            <h3 className="text-lg font-semibold mb-3 text-ink">{card.title}</h3>
            <p className="text-sm leading-relaxed text-muted">{card.description}</p>
          </div>
        ))}
      </div>

      <div className="animate-on-scroll delay-500 relative max-w-2xl mx-auto text-center">
        <div className={`p-8 ${cardClass}`}>
          <p className="text-lg italic leading-relaxed mb-4 text-ink">{quote}</p>
          <p className="text-sm font-medium text-accent-text">{attribution}</p>
        </div>
      </div>
    </Section>
  )
}
