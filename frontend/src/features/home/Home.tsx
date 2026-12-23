import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, Check, ChevronDown, CirclePlay, Flame, Leaf, Plane, Repeat2, Target, Wallet } from 'lucide-react'
import './home.css'

const features = [
  [Wallet, 'Track spending', 'Log income, expenses and transfers. See what’s left to spend after you set money aside.'],
  [Repeat2, 'Build habits', 'Set a schedule, check in and see your streak grow with every completed habit.'],
  [Target, 'Save for a goal', 'Choose a target and deadline. Track contributions and see how much to save each month.'],
  [ChartNoAxesCombined, 'Follow your net worth', 'Bring your assets and debts together and compare monthly snapshots over time.'],
] as const

// Illustrative balances for the public preview, independent of account data.
const balances = [210000,219000,215000,226000,224000,241000,252000,246000,259000,275000,270000,286000,291000,288000,303000,319000,315000,332000,346000,351000,347000,360000,376000,385000]
const periods = { '3M': 6, '6M': 12, '1Y': 24 }
type Period = keyof typeof periods

function Snapshot() {
  const [period, setPeriod] = useState<Period>('6M')
  const data = balances.slice(-periods[period])
  const latest = data[data.length - 1]
  const change = (latest / data[0] - 1) * 100
  const line = data.map((value, i) => (i ? 'L' : 'M') + (i * 360 / (data.length - 1)) + ' ' +
    (112 - (value - data[0]) * 98 / (latest - data[0]))).join(' ')
  return <div className="lf-example" aria-label="Example account">
    <div className="lf-chart">
      <div className="lf-row"><span>Net worth</span><small>Example</small></div>
      <div className="lf-amount" aria-live="polite">₹{latest.toLocaleString('en-IN')} <span><ArrowUpRight size={15}/>{change.toFixed(1)}%</span></div>
      <svg viewBox="0 0 360 130" role="img" aria-label={'Example net worth over ' + period + ', up ' + change.toFixed(1) + ' percent'}>
        <defs><linearGradient id="balanceTint" x2="0" y2="1"><stop stopColor="#37c693" stopOpacity=".38"/><stop offset="1" stopColor="#37c693" stopOpacity="0"/></linearGradient></defs>
        <path d="M0 20H360M0 65H360M0 110H360" stroke="#e4eee9" strokeDasharray="4 5" />
        <path d={line + ' V130 H0 Z'} fill="url(#balanceTint)"/>
        <path d={line} fill="none" stroke="#00956b" strokeLinejoin="round" strokeLinecap="round" style={{strokeWidth: 3.5}}/>
        <circle cx="360" cy="14" r="10" fill="#bfefdb"/><circle cx="360" cy="14" r="5" fill="#008964"/>
      </svg>
      <div className="lf-row"><span>Time range</span><div role="group" aria-label="Chart period">
        {(Object.keys(periods) as Period[]).map(key => <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{key}</button>)}
      </div></div>
    </div>
    <div className="lf-streak"><i><Flame size={22} fill="currentColor"/></i><div>14-day streak<small>Spending check-in</small></div></div>
    <div className="lf-trip"><i><Plane size={22}/></i><div><div className="lf-row">Travel fund <b>75%</b></div><div className="lf-bar"/><small>₹45,000 of ₹60,000</small></div></div>
  </div>
}

function Start() {
  return <Link className="lf-btn" to="/register">Get started free <ArrowRight size={18}/></Link>
}

export default function Home() {
  return <div className="lf-home">
    <div className="lf-sky">
      <div className="lf-head lf-wrap" role="banner">
        <Link className="lf-logo" to="/"><img width="37" src="/leaf.svg" alt=""/>Finleaf</Link>
        <div role="navigation" aria-label="Explore"><a href="#features">Features</a><a href="#steps">How it works</a><a href="#faq">FAQ</a></div>
        <div><Link to="/login">Sign in</Link><Start/></div>
      </div>
      <div className="lf-hero lf-wrap">
        <div>
          <div className="lf-kicker"><Leaf size={16}/> Personal finance, simplified</div>
          <h1>Small habits.<br/><em>Lasting growth.</em></h1>
          <p>Track your spending, build better money habits and watch your net worth grow. All in one place.</p>
          <div className="lf-actions"><Start/><a href="#steps"><CirclePlay size={20}/> How it works</a></div>
        </div>
        <Snapshot/>
      </div>
    </div>
    <main className="lf-wrap">
      <section id="features">
        <div className="lf-kicker">Features</div>
        <h2>From daily spending to long-term goals</h2>
        <div className="lf-grid">{features.map(([Icon,title,description]) => <article key={title}>
          <i><Icon size={25}/></i><h3>{title}</h3><p>{description}</p>
        </article>)}</div>
      </section>
      <section id="steps">
        <div><div className="lf-kicker">How it works</div><h2>Start with one habit.</h2><Start/></div>
        <ol>{['Add your accounts and opening balances.', 'Log a purchase and set a daily check-in.', 'Choose a savings goal and review your progress.'].map(step => <li key={step}><Check size={19}/>{step}</li>)}</ol>
      </section>
      <section id="faq">
        <h2>Common questions</h2>
        {[
          ['Do I need to connect my bank?', 'No. Enter balances and transactions yourself. Finleaf doesn’t ask for your bank login.'],
          ['Does setting a goal move money?', 'No. Contributions reserve part of your tracked balance in Finleaf. You control the actual money in your bank account.'],
          ['Is Finleaf free to try?', 'Yes. This preview runs on free hosting and can take a few minutes to wake up. The database expires on January 21, 2027. Use sample data only and export anything you want to keep before then.'],
        ].map(([q,a]) => <details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}
      </section>
    </main>
    <footer><div className="lf-wrap lf-row"><span>© Finleaf</span><Link to="/login">Sign in</Link><a href="#">Back to top ↑</a></div></footer>
  </div>
}
