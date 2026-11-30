import type { Brand } from '../brand'
import { Section, SectionHeader, cardClass, iconBoxClass } from './Section'

const delays = ['delay-200', 'delay-300', 'delay-400']

export default function Features({ id, cards, ...header }: Brand['features']) {
  return (
    <Section id={id}>
      <SectionHeader {...header} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {cards.map((card, i) => (
          <article
            key={card.title}
            className={`animate-on-scroll ${delays[i]} group relative p-8 ${cardClass} transition-all duration-200 cursor-default`}
          >
            <div className={`mb-6 ${iconBoxClass}`}>{card.icon}</div>
            <span className="inline-block text-[11px] font-semibold text-accent-text tracking-widest uppercase mb-3">{card.tag}</span>
            <h3 className="text-xl font-semibold mb-3 text-ink">{card.title}</h3>
            <p className="text-sm leading-relaxed text-muted">{card.description}</p>
          </article>
        ))}
      </div>
    </Section>
  )
}
