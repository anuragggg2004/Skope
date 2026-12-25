import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import Navbar from '../components/Navbar'

const STREAM_PREVIEWS = {
  'Maths & Computing': {
    archetype: 'The Analyst',
    exams: ['JEE Main', 'BITSAT', 'CUET', 'IPMAT'],
    careers: ['Data Scientist', 'Quantitative Analyst', 'Product Systems Engineer'],
    note: 'If your mock percentile sits under 90, Skope redirects you away from unrealistic IIT expectations toward high-placement options like DAIICT, Thapar, or Actuarial Science.'
  },
  'Biology & Biotech': {
    archetype: 'The Builder',
    exams: ['NEET', 'IISER IAT', 'NEST', 'CUET'],
    careers: ['Biomedical Engineer', 'Clinical Data Manager', 'Genomics Researcher'],
    note: 'Beyond MBBS, Skope maps real research and clinical data careers at IISERs, NISER, and life-science institutes that match your budget.'
  },
  'Art & Design': {
    archetype: 'The Creator',
    exams: ['UCEED', 'NID DAT', 'SEED', 'NIFT'],
    careers: ['Product Designer (UX)', 'Interaction Technologist', 'Industrial Designer'],
    note: 'Most PCM and Humanities students never hear about IIT Bombay B.Des via UCEED. Skope surfaces design schools alongside portfolio trade-offs.'
  },
  'Commerce & Strategy': {
    archetype: 'The Strategist',
    exams: ['CUET', 'IPMAT', 'NPAT', 'SET'],
    careers: ['Product Manager', 'Actuarial Analyst', 'Corporate Finance Associate'],
    note: 'Evaluates whether an integrated MBA, DU honours degree, or specialist finance credential fits your risk tolerance and family budget.'
  },
  'Physics & Research': {
    archetype: 'The Explorer',
    exams: ['IISER IAT', 'NEST', 'JEE Main', 'JGEEBILS'],
    careers: ['Aerospace Systems Engineer', 'Geoinformatics Specialist', 'Applied Physicist'],
    note: 'Separates students who genuinely enjoy theoretical science from those chasing engineering salaries.'
  }
}

const FAQ_LIST = [
  {
    q: 'Is this a real conversation or a fixed quiz?',
    a: 'It is a live 8-turn adaptive interview. Every follow-up reacts directly to your Class 12 subjects, pre-board scores, and actual interests without overwhelming forms.'
  },
  {
    q: 'Will Skope recommend colleges outside my family budget?',
    a: 'No. You choose your annual education budget (tuition plus living costs) before report generation, and every college filters strictly within that cap.'
  },
  {
    q: 'What if my Class 12 board results are not out yet?',
    a: 'Share your pre-board marks or realistic range right now. You can retake the check-in anytime after final results arrive.'
  },
  {
    q: 'Does Skope only cover PCM and engineering?',
    a: 'No. It covers PCM, PCB, Commerce, Humanities, Design (UCEED/NID), Law (CLAT/LSAT), Management (IPMAT/CUET), Science Research (IISER/NISER), and niche fields.'
  },
  {
    q: 'Do colleges pay to appear in PathReports?',
    a: 'Never. Skope accepts zero sponsorships or paid placements. Every card surfaces fees, eligibility guardrails, and honest student trade-offs.'
  },
  {
    q: 'Can I save or print my report for my parents?',
    a: 'Yes. You can export a clean summary image card or print the full PathReport as a structured PDF.'
  }
]

export default function LandingPage() {
  const navigate = useNavigate()
  const { user, pathReport } = useAuth()
  const [selectedStream, setSelectedStream] = useState('Maths & Computing')
  const [openFaq, setOpenFaq] = useState(0)

  const handleStart = () => {
    sessionStorage.setItem('skope_assessment_started', 'true')
    if (user) {
      navigate(pathReport ? '/result' : '/form')
    } else {
      sessionStorage.setItem('initial_diagnostic_message', "Let's build your PathReport.")
      navigate('/login')
    }
  }

  const activePreview = STREAM_PREVIEWS[selectedStream]

  return (
    <div className="min-h-screen text-[#111111] font-jakarta">
      <Navbar />

      <main id="main-content" className="pt-24 pb-20">
        {/* ══ 1. VINTEX WARM SAND STUDIO WORKSPACE HERO ══════════ */}
        <section className="max-w-[1260px] mx-auto px-5 sm:px-8 pt-4 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* LEFT RAIL: Selector, Giant Metric, Sunny Gold 3-Stat Block */}
            <div className="lg:col-span-3 space-y-6">
              <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#e8e2da]/90 border border-black/5">
                <span className="w-8 h-8 rounded-full bg-white flex items-center justify-center font-mono text-xs font-bold text-[#111111] shadow-sm">
                  12
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#111111]">Skope Decision OS</p>
                  <p className="text-[11px] text-[#5c5955]">Class 12 · India</p>
                </div>
              </div>

              <div>
                <p className="text-6xl sm:text-7xl font-semibold tracking-[-0.04em] text-[#111111] leading-none">
                  15
                </p>
                <p className="text-sm text-[#5c5955] mt-2">
                  Balanced colleges per report
                </p>
              </div>

              {/* Sunny Gold Stat Block (VinteX signature component) */}
              <div className="rounded-[24px] bg-[#f3cb45] text-[#111111] p-5 shadow-md">
                <div className="flex items-center justify-between mb-5">
                  <span className="text-xs font-semibold">PathReport Mix</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#4f5de8] text-white text-[10.5px] font-semibold">
                    Verified
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-2xl font-bold">247</p>
                    <p className="text-[11px] text-[#111111]/75">Indexed</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold">5</p>
                    <p className="text-[11px] text-[#111111]/75">Gems</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold">8</p>
                    <p className="text-[11px] text-[#111111]/75">Turns</p>
                  </div>
                </div>
              </div>
            </div>

            {/* CENTER FOCUS STACK: Tilted Spotlight Card + Editorial Headline */}
            <div className="lg:col-span-6 space-y-5">
              {/* Top Card: Headline & Visual Courtyard Banner */}
              <div className="vintex-card p-6 sm:p-7">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#5c5955]">
                    Honest Career Clarity
                  </span>
                  <span className="px-3 py-1 rounded-full bg-[#dcfce7] text-[#15803d] text-[11px] font-semibold">
                    Free · Class 12
                  </span>
                </div>

                <h1 className="font-editorial text-[clamp(38px,5vw,56px)] leading-[0.98] tracking-[-0.02em] text-[#111111] mb-4 font-normal">
                  Careers that finally make sense.
                </h1>

                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-black/10 text-xs">
                  <div>
                    <p className="text-[#5c5955] mb-0.5">Format</p>
                    <p className="font-semibold text-[#111111]">8-Turn Chat</p>
                  </div>
                  <div>
                    <p className="text-[#5c5955] mb-0.5">Guardrails</p>
                    <p className="font-semibold text-[#111111]">Real Cutoffs</p>
                  </div>
                  <div>
                    <p className="text-[#5c5955] mb-0.5">Bias</p>
                    <p className="font-semibold text-[#111111]">Zero Paid Ads</p>
                  </div>
                </div>
              </div>

              {/* Signature Gently Tilted Spotlight Action Card */}
              <div className="vintex-card p-6 sm:p-7 lg:rotate-[-1.25deg] transition-transform duration-300 hover:rotate-0">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="text-lg font-semibold text-[#111111]">
                    Live Diagnostic Check-In
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#d63b2f] text-white text-[11px] font-semibold">
                      High Priority
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#f3cb45] text-[#111111] text-[11px] font-semibold">
                      Active
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl overflow-hidden mb-5 border border-black/10 h-[180px] relative">
                  <img
                    src="/hero-skope.jpg"
                    width={1920}
                    height={1080}
                    fetchPriority="high"
                    alt="Indian Class 12 student standing still amid a fast-moving crowd of students in a coaching courtyard at dusk"
                    className="w-full h-full object-cover object-[56%_48%]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-[#5c5955]">
                    <span className="block text-[#111111] font-semibold text-sm">
                      Stop guessing from coaching posters.
                    </span>
                    Get 3 realistic careers, 15 colleges, and 20 degrees.
                  </div>

                  <button
                    type="button"
                    onClick={handleStart}
                    className="btn-pill-dark min-h-[44px]"
                  >
                    <span>{pathReport ? 'Open PathReport' : 'Ask AI to start'}</span>
                    <span aria-hidden="true">↗</span>
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT RAIL: Quick Requests Action List */}
            <div className="lg:col-span-3 space-y-5">
              <div className="vintex-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-[#111111]">Quick Actions</h2>
                  <button
                    type="button"
                    onClick={handleStart}
                    className="text-xs font-semibold text-[#5c5955] hover:text-[#111111]"
                  >
                    + Start
                  </button>
                </div>

                <div className="divide-y divide-black/10">
                  {[
                    { label: 'Run the 8-question Class 12 reality check', action: handleStart },
                    {
                      label: 'Preview Careers by Class 12 stream',
                      action: () => document.getElementById('diagnostic-preview')?.scrollIntoView({ behavior: 'smooth' })
                    },
                    {
                      label: 'Inspect why college cutoffs never lie',
                      action: () => document.getElementById('why-skope')?.scrollIntoView({ behavior: 'smooth' })
                    }
                  ].map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={item.action}
                      className="w-full py-3.5 text-left flex items-center justify-between gap-3 text-xs text-[#111111] hover:text-[#4f5de8] transition-colors"
                    >
                      <span className="leading-snug font-medium">{item.label}</span>
                      <span aria-hidden="true" className="shrink-0 text-[10px]">▶</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="vintex-card p-6 flex flex-col justify-between gap-4">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#e0e4fc] text-[#3743b8] text-[10.5px] font-semibold mb-3">
                    AI Counsellor
                  </span>
                  <h2 className="font-editorial text-2xl text-[#111111] leading-tight">
                    Say what you are confused about.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleStart}
                  className="btn-pill-soft w-full justify-between min-h-[44px]"
                >
                  <span>Start Check-In</span>
                  <span aria-hidden="true">↗</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ══ 2. 3-COLUMN GUARDRAIL FEATURES ══════════════════════ */}
        <section id="why-skope" className="max-w-[1260px] mx-auto px-5 sm:px-8 py-14">
          <div className="max-w-[640px] mb-10">
            <h2 className="font-editorial text-[clamp(36px,4.5vw,54px)] leading-[1.02] text-[#111111] mb-3 font-normal">
              Built against herd mistakes
            </h2>
            <p className="text-[15px] text-[#5c5955] leading-relaxed">
              Every recommendation passes deterministic Indian eligibility guardrails, fee limits, and student sentiment checks.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                badge: 'Eligibility',
                badgeCls: 'bg-[#d63b2f] text-white',
                title: 'Deterministic Cutoff Guardrails',
                body: 'Server rules flag IIT, NIT, and BITS reaches whenever board marks or mock percentiles sit below threshold.'
              },
              {
                badge: '5 Gems',
                badgeCls: 'bg-[#f3cb45] text-[#111111]',
                title: 'Budget-Locked Hidden Gems',
                body: 'Surfaces high-ROI institutions like DAIICT, Plaksha, Krea, and IISERs filtered strictly inside your budget.'
              },
              {
                badge: 'Interactive',
                badgeCls: 'bg-[#dcfce7] text-[#15803d]',
                title: 'Live What-If Modeling',
                body: 'Test score drops, city limits, or stream switches inside your PathReport without restarting from scratch.'
              }
            ].map((card) => (
              <article key={card.title} className="vintex-card p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div>
                  <span className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold mb-4 ${card.badgeCls}`}>
                    {card.badge}
                  </span>
                  <h3 className="text-lg font-semibold text-[#111111] mb-2">{card.title}</h3>
                  <p className="text-sm text-[#5c5955] leading-relaxed">{card.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ══ 3. STREAM PREVIEW BENTO ═════════════════════════════ */}
        <section id="diagnostic-preview" className="max-w-[1260px] mx-auto px-5 sm:px-8 py-14">
          <div className="vintex-card p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#4f5de8] font-semibold mb-2">
                Stream Explorer
              </p>
              <h2 className="font-editorial text-[clamp(32px,4vw,46px)] leading-[1.04] text-[#111111] mb-3 font-normal">
                Preview your sample map
              </h2>
              <p className="text-sm text-[#5c5955] leading-relaxed mb-6">
                Pick a direction below to inspect how Skope reframes archetypes, careers, and entrance exams.
              </p>

              <div className="space-y-2" role="tablist" aria-label="Sample student interests">
                {Object.keys(STREAM_PREVIEWS).map((key) => {
                  const active = selectedStream === key
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedStream(key)}
                      className={`w-full text-left px-4 py-3 rounded-2xl border text-[13.5px] font-semibold transition-colors flex items-center justify-between min-h-[44px] ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#f8f6f2] text-[#111111] border-black/10 hover:border-black/30'
                      }`}
                    >
                      <span>{key}</span>
                      <span className="font-mono text-[11px]">
                        {active ? 'Selected' : 'Preview ↗'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div role="tabpanel" className="rounded-3xl bg-[#f8f6f2] border border-black/10 p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/10">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#5c5955] block mb-1">
                      Archetype
                    </span>
                    <h3 className="font-editorial text-3xl text-[#111111] font-normal">
                      {activePreview.archetype}
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#f3cb45] text-[#111111] text-xs font-semibold">
                    {selectedStream}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#5c5955] mb-2">
                      Matching Careers
                    </h4>
                    <ul className="space-y-2 text-sm text-[#111111]">
                      {activePreview.careers.map((c) => (
                        <li key={c} className="px-3.5 py-2.5 rounded-xl bg-white border border-black/10 font-medium">
                          {c}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#5c5955] mb-2">
                      Entrance Paths
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {activePreview.exams.map((ex) => (
                        <span key={ex} className="font-mono text-xs px-3 py-1.5 rounded-full bg-white border border-black/10 text-[#111111]">
                          {ex}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <p className="text-sm text-[#5c5955] leading-relaxed bg-white rounded-2xl p-4 border border-black/10">
                  {activePreview.note}
                </p>

                <button type="button" onClick={handleStart} className="btn-pill-dark min-h-[44px]">
                  <span>Run your 8-step check-in</span>
                  <span aria-hidden="true">↗</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ══ 4. FAQ ══════════════════════════════════════════════ */}
        <section id="faq" className="max-w-[1260px] mx-auto px-5 sm:px-8 py-14">
          <div className="vintex-card p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4">
              <h2 className="font-editorial text-[clamp(32px,4vw,44px)] leading-[1.05] text-[#111111] font-normal">
                Questions students actually ask
              </h2>
            </div>

            <div className="lg:col-span-8 divide-y divide-black/10">
              {FAQ_LIST.map((item, idx) => {
                const isOpen = openFaq === idx
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="w-full py-4 text-left flex items-center justify-between gap-4 text-[#111111] min-h-[48px]"
                    >
                      <span className="text-[15.5px] font-semibold">{item.q}</span>
                      <span className="font-mono text-lg text-[#5c5955]" aria-hidden="true">
                        {isOpen ? '-' : '+'}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="pb-4 pr-8 text-sm text-[#5c5955] leading-relaxed">{item.a}</p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="max-w-[1260px] mx-auto px-5 sm:px-8 pb-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5c5955]">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-[#111111]">Skope</span>
          <span>Career and college clarity for Indian Class 12 students.</span>
        </div>
        <div className="flex items-center gap-5">
          <a href="https://discord.gg/ANeWgGASWm" target="_blank" rel="noopener noreferrer" className="hover:text-[#111111]">
            Discord
          </a>
          <button type="button" onClick={() => navigate('/login')} className="hover:text-[#111111]">
            Sign in
          </button>
          <span>2026</span>
        </div>
      </footer>
    </div>
  )
}
