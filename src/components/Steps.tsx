import type { Brand } from '../brand'
import { Section, SectionHeader, cardClass } from './Section'

const delays = ['delay-100', 'delay-200', 'delay-300', 'delay-400']

export default function Steps({ id, steps, ...header }: Brand['steps']) {
  return (
    <Section id={id} threshold={0.05} alt width="max-w-3xl">
      <SectionHeader {...header} />
      <div className="flex flex-col gap-6">
        {steps.map((step, i) => (
          <div key={step.number} className={`animate-on-scroll ${delays[i]} group p-7 ${cardClass} transition-all duration-200`}>
            <div className="flex items-start gap-5">
              <div className="shrink-0 w-10 h-10 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center">
                <span className="text-xs font-bold text-accent-text">{step.number}</span>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold mb-1 text-ink">{step.title}</h3>
                <p className="text-sm font-medium text-accent-text mb-2">{step.description}</p>
                <p className="text-sm leading-relaxed text-muted">{step.detail}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}
