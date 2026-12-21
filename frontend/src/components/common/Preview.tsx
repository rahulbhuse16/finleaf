import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Section } from '../../app/router/sections'

export default function Preview({ item }: { item: Section }) {
  return <section className="tile preview">
    <div className={'symbol ' + item.color}><item.icon /></div>
    <h2>{item.title}</h2>
    <p>{item.description}</p>
    <p>This feature is planned for Phase {item.phase}. Data entry is unavailable in this preview.</p>
    <Link to="/dashboard" className="inline-flex items-center gap-2 mt-6"><ArrowLeft size={16} />Back to overview</Link>
  </section>
}
