import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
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
    q: 'Am I cooked if my mock percentile sits below 85%?',
    a: 'Not even close. Skope shows where 75% board cutoffs actually unlock strong hidden-gem tech, design, economics, and science colleges instead of doomscrolling drop-year posts at 2 AM.'
  },
  {
    q: 'Should I take a drop year or is it just copium?',
    a: 'Take a drop only if you know the exact gap and enjoy studying the subjects daily. Otherwise, joining an underrated degree + building projects beats isolating yourself for another year of FOMO.'
  },
  {
    q: 'I took PCM/PCB, but I lowkey hate coaching Physics. Any real exits?',
    a: 'Loads. From UCEED/NID Design and Computational Biology to Actuarial Analytics, Quantitative Economics, and Data + Design degrees, Skope recommends modern 2026 programs outside the textbook rat race.'
  },
  {
    q: 'Will Skope recommend colleges outside my family budget?',
    a: 'Zero chance. You lock your annual budget ceiling (tuition plus hostel) first, and PathReports filter out expensive Tier-3 traps automatically.'
  },
  {
    q: 'Do colleges pay to rank higher inside PathReports?',
    a: 'No cap: zero ad-funded university deals. Every college gets separated Institutional Quality vs Personal Compatibility scores plus candid student Reddit verdicts.'
  },
  {
    q: 'Can I download and hand this to my parents?',
    a: 'Yes. Print Report exports a parent-friendly executive PDF explaining degree jargon, total 4-year fees, placement reality, and backup plans.'
  }
]

const EASE_EXPO = [0.16, 1, 0.3, 1]

export default function LandingPage() {
  const navigate = useNavigate()
  const { user, pathReport } = useAuth()
  const [selectedStream, setSelectedStream] = useState('Maths & Computing')
  const [openFaq, setOpenFaq] = useState(0)
  const [heroLoaded, setHeroLoaded] = useState(false)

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
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#050b18] text-[#f8fafc] font-jakarta">
        <Navbar />

        <main id="main-content">
          {/* ══ 1. FULL-BLEED CINEMATIC HERO (Left-side centered framing) ════════ */}
          <section className="relative min-h-[96vh] w-full flex items-center overflow-hidden bg-[#050b18]">
            <img
              src="/hero-skope.jpg"
              width={1920}
              height={1080}
              onLoad={() => setHeroLoaded(true)}
              alt="Indian Class 12 student standing still amid a fast-moving coaching courtyard crowd at dusk"
              className={`absolute inset-0 w-full h-full object-cover object-[60%_45%] transition-opacity duration-700 ${
                heroLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />

            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(5, 11, 24,0.90) 0%, rgba(5, 11, 24,0.68) 46%, rgba(5, 11, 24,0.22) 100%)'
              }}
            />

            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(5, 11, 24,0.52) 0%, rgba(5, 11, 24,0.08) 45%, rgba(5, 11, 24,0.94) 100%)'
              }}
            />

            <div className="relative z-10 w-full max-w-[1220px] mx-auto px-5 sm:px-8 pt-24 pb-12">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: EASE_EXPO }}
                className="max-w-[640px] text-left"
              >
                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#0a162c]/85 border border-[#2563eb]/40 text-[12.5px] sm:text-[13px] text-[#60a5fa] font-semibold tracking-wide mb-5 backdrop-blur-md">
                  Zero coaching copium · Built for Indian Class 12 reality
                </span>

                <h1 className="font-jakarta font-bold text-[clamp(44px,6.8vw,82px)] leading-[0.98] tracking-[-0.035em] text-white mb-5">
                  Careers that finally
                  <br />
                  make sense.
                </h1>

                <p className="text-[15px] sm:text-[16px] text-[#cbd5e1] leading-relaxed max-w-[560px] mb-7">
                  Watching 2x one-shots at 2 AM while relatives ask about "IIT-B CSE"? Skip the delulu. Get 15 honest colleges, modern courses, and zero ad-funded noise.
                </p>

                <div className="flex flex-wrap items-center gap-4 mb-8">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={handleStart}
                    className="btn-nayo-emerald pl-6 pr-2.5 py-2 min-h-[48px]"
                  >
                    <span>{pathReport ? 'Open your PathReport' : 'Start your check-in'}</span>
                    <span
                      className="w-8 h-8 rounded-full bg-white text-[#2563eb] inline-flex items-center justify-center text-[13px] font-bold"
                      aria-hidden="true"
                    >
                      ↗
                    </span>
                  </motion.button>

                  <motion.a
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    href="#diagnostic-preview"
                    className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#0a162c]/80 backdrop-blur-md text-[13.5px] font-medium text-white hover:border-[#60a5fa]/70 px-5 py-2.5 min-h-[48px] transition-colors no-underline"
                  >
                    Preview stream maps
                  </motion.a>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[12px] text-[#cbd5e1] font-medium">
                  <span>8-turn adaptive check-in</span>
                  <span>Budget-locked filter</span>
                  <span>Zero sponsored colleges</span>
                </div>
              </motion.div>
            </div>
          </section>

          {/* ══ 2. DARK EMERALD DOUBLE-BEZEL GUARDRAIL BENTO ═════════ */}
          <section
            id="why-skope"
            className="relative py-20 sm:py-28 px-5 sm:px-8 border-t border-white/10"
            style={{
              backgroundColor: '#050b18',
              backgroundImage:
                'radial-gradient(65% 45% at 50% 0%, rgba(37, 99, 235, 0.12) 0%, transparent 72%)'
            }}
          >
            <div className="max-w-[1220px] mx-auto">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.55, ease: EASE_EXPO }}
                className="max-w-[680px] mb-14"
              >
                <span className="inline-block px-3 py-1 rounded-full bg-[#2563eb]/15 border border-[#2563eb]/30 text-[#60a5fa] font-mono text-[11px] font-semibold uppercase tracking-wider mb-4">
                  Real Talk · Zero Delulu
                </span>
                <h2 className="font-jakarta font-bold text-[clamp(34px,4.8vw,56px)] leading-[1.04] tracking-[-0.03em] text-white mb-4">
                  Forget guesswork and Sharmaji ka beta advice
                </h2>
                <p className="text-[16px] text-[#cbd5e1] leading-relaxed">
                  Everyone picks PCM/PCB on autopilot and spirals about 75% board cutoffs later. Skope checks your actual marks, skills, and family budget before naming one campus.
                </p>
              </motion.div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Card 1: Double-bezel cutoff eligibility card */}
                <motion.article
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: 0.04, ease: EASE_EXPO }}
                  whileHover={{ y: -6 }}
                  className="rounded-[28px] border border-white/10 hover:border-[#2563eb]/40 bg-white/[0.02] p-2.5 flex flex-col transition-colors"
                >
                  <div
                    className="h-[270px] rounded-[20px] border border-white/10 p-5 flex flex-col justify-between mb-4"
                    style={{
                      background:
                        'radial-gradient(80% 70% at 75% 15%, rgba(37, 99, 235, 0.22), rgba(7, 21, 29, 0.96) 72%)'
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#2563eb] text-white font-mono text-[10px] font-bold">
                        100% Verified
                      </span>
                      <span className="font-mono text-[10.5px] text-[#94a3b8]">Cutoffs</span>
                    </div>

                    <div className="space-y-2">
                      {[
                        { name: 'IIT Campuses', tier: 'JEE Adv · 97%+' },
                        { name: 'DAIICT Gandhinagar', tier: 'JEE Main 75%+' },
                        { name: 'IIT Bombay B.Des', tier: 'UCEED Path' }
                      ].map((row) => (
                        <div key={row.name} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-[12px]">
                          <span className="font-semibold text-white truncate">{row.name}</span>
                          <span className="font-mono text-[10.5px] text-[#60a5fa] shrink-0">{row.tier}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                    <div className="px-2.5 pb-2.5">
                    <h3 className="text-[18px] font-bold text-white mb-1.5">
                      No More Cutoff Copium
                    </h3>
                    <p className="text-[13.5px] text-[#94a3b8] leading-relaxed">
                      Mock percentile under 90? Skope flags unreachable Tier-1 fantasies immediately instead of feeding you 2 AM drop-year delusion.
                    </p>
                  </div>
                </motion.article>

                {/* Card 2: Double-bezel animated ROI comparison card */}
                <motion.article
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: 0.12, ease: EASE_EXPO }}
                  whileHover={{ y: -6 }}
                  className="rounded-[28px] border border-white/10 hover:border-[#2563eb]/40 bg-white/[0.02] p-2.5 flex flex-col transition-colors"
                >
                  <div
                    className="h-[270px] rounded-[20px] border border-white/10 p-5 flex flex-col justify-between mb-4"
                    style={{
                      background:
                        'radial-gradient(75% 65% at 25% 15%, rgba(37, 99, 235, 0.18), rgba(7, 21, 29, 0.96) 72%)'
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[#cbd5e1]">5 HIDDEN GEMS</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/[0.08] border border-white/15 text-[#60a5fa] font-semibold">
                        Unpaid
                      </span>
                    </div>

                    <div className="space-y-3.5 my-auto">
                      <div>
                        <div className="flex justify-between text-[11.5px] mb-1.5">
                          <span className="text-white font-semibold">DAIICT / Plaksha Gems</span>
                          <span className="font-mono text-[#60a5fa] font-semibold">High ROI</span>
                        </div>
                        <div className="w-full h-5 rounded-r-full bg-white/[0.04] overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            whileInView={{ width: '86%' }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.85, ease: EASE_EXPO }}
                            className="h-full rounded-r-full bg-gradient-to-r from-[#1d4ed8] to-[#60a5fa]"
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[11.5px] mb-1.5">
                          <span className="text-[#94a3b8]">Hyped Private Tier-3</span>
                          <span className="font-mono text-[#94a3b8]">Low ROI</span>
                        </div>
                        <div className="w-full h-5 rounded-r-full bg-white/[0.04] overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            whileInView={{ width: '42%' }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.85, delay: 0.1, ease: EASE_EXPO }}
                            className="h-full rounded-r-full bg-gradient-to-r from-[#475569] to-[#94a3b8]"
                          />
                        </div>
                      </div>
                    </div>

                    <p className="font-mono text-[10.5px] text-[#94a3b8]">
                      Filtered strictly inside your annual fee cap
                    </p>
                  </div>

                  <div className="px-2.5 pb-2.5">
                    <h3 className="text-[18px] font-bold text-white mb-1.5">
                      Hidden Gems Over Tier-3 Hype
                    </h3>
                    <p className="text-[13.5px] text-[#94a3b8] leading-relaxed">
                      Unlocks underrated high-ROI campuses like DAIICT, Plaksha, Krea, and IISERs without bursting your parents' fee ceiling.
                    </p>
                  </div>
                </motion.article>

                {/* Card 3: Double-bezel What-If modeling card */}
                <motion.article
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: 0.2, ease: EASE_EXPO }}
                  whileHover={{ y: -6 }}
                  className="rounded-[28px] border border-white/10 hover:border-[#2563eb]/40 bg-white/[0.02] p-2.5 flex flex-col transition-colors"
                >
                  <div
                    className="h-[270px] rounded-[20px] border border-white/10 p-5 flex flex-col justify-between mb-4"
                    style={{
                      background:
                        'radial-gradient(75% 60% at 80% 80%, rgba(37, 99, 235, 0.2), rgba(7, 21, 29, 0.96) 72%)'
                    }}
                  >
                    <div className="bg-white/[0.06] rounded-2xl p-3.5 border border-white/10">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#60a5fa] font-semibold block mb-1">
                        What-If Scenario
                      </span>
                      <p className="text-[12px] font-medium text-white leading-relaxed">
                        "What if my boards land at 76% and I pivot to Design or Analytics?"
                      </p>
                    </div>
                    <div className="bg-[#0b202b] text-white rounded-2xl p-3.5 border border-[#2563eb]/30">
                      <p className="text-[12px] text-[#e2e8f0] leading-relaxed">
                        Recomputes 3 careers, 15 colleges, and backup exams instantly without restarting.
                      </p>
                    </div>
                  </div>

                  <div className="px-2.5 pb-2.5">
                    <h3 className="text-[18px] font-bold text-white mb-1.5">
                      Plot-Twist &amp; Backup Testing
                    </h3>
                    <p className="text-[13.5px] text-[#94a3b8] leading-relaxed">
                      Boards going south or hate rotational physics? Simulate any What-If pivot inside your report in one click.
                    </p>
                  </div>
                </motion.article>
              </div>
            </div>
          </section>

          {/* ══ 3. STREAM EXPLORER DOUBLE-BEZEL GLASS SECTION ═══════ */}
          <section id="diagnostic-preview" className="bg-[#050b18] py-16 sm:py-24 px-4 sm:px-8 border-t border-white/10">
            <div className="max-w-[1220px] mx-auto rounded-[32px] border border-white/10 bg-white/[0.02] p-2.5 shadow-2xl">
              <div
                className="rounded-[24px] border border-white/10 p-6 sm:p-12 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
                style={{
                  background:
                    'radial-gradient(60% 60% at 85% 20%, rgba(37, 99, 235, 0.16) 0%, rgba(6, 18, 26, 0.96) 72%)'
                }}
              >
                <div className="lg:col-span-5">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#60a5fa] font-semibold mb-3">
                    Stream Explorer
                  </p>
                  <h2 className="font-jakarta font-bold text-[clamp(32px,4.2vw,48px)] leading-[1.05] tracking-[-0.03em] text-white mb-4">
                    Built for paths that actually hold up
                  </h2>
                  <p className="text-[14.5px] text-[#cbd5e1] leading-relaxed mb-7">
                    Eight light conversational questions separate genuine interest from herd pressure. Pick a focus below to preview how Skope reframes your choices.
                  </p>

                  <div className="flex flex-col gap-2" role="tablist" aria-label="Sample student interests">
                    {Object.keys(STREAM_PREVIEWS).map((key) => {
                      const active = selectedStream === key
                      return (
                        <motion.button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          whileHover={{ x: 4 }}
                          whileTap={{ scale: 0.99 }}
                          onClick={() => setSelectedStream(key)}
                          className={`text-left px-4 py-3 rounded-2xl border text-[13.5px] font-semibold transition-all flex items-center justify-between min-h-[44px] ${
                            active
                              ? 'bg-gradient-to-r from-[#2563eb] to-[#60a5fa] text-white border-transparent shadow-lg'
                              : 'bg-white/[0.04] border-white/15 text-[#cbd5e1] hover:text-white hover:border-[#2563eb]/50'
                          }`}
                        >
                          <span>{key}</span>
                          <span className={`font-mono text-[11px] ${active ? 'text-white font-bold' : 'text-[#94a3b8]'}`}>
                            {active ? 'Selected' : 'Preview ↗'}
                          </span>
                        </motion.button>
                      )
                    })}
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={selectedStream}
                      role="tabpanel"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: EASE_EXPO }}
                      className="rounded-[24px] bg-[#050b18]/80 backdrop-blur-2xl border border-white/15 p-6 sm:p-8 shadow-2xl"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-white/15">
                        <div>
                          <span className="font-mono text-[11px] uppercase tracking-wider text-[#94a3b8] block mb-1">
                            Sample Archetype
                          </span>
                          <h3 className="font-jakarta font-bold text-[30px] leading-none text-white">
                            {activePreview.archetype}
                          </h3>
                        </div>
                        <span className="font-mono text-[11px] px-3 py-1 rounded-full bg-[#2563eb]/15 border border-[#2563eb]/30 text-[#60a5fa] font-semibold">
                          {selectedStream}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                        <div>
                          <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#94a3b8] mb-2.5">
                            Matching Careers
                          </h4>
                          <ul className="space-y-2 text-[13.5px] text-white">
                            {activePreview.careers.map((career) => (
                              <li key={career} className="px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                                {career}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#94a3b8] mb-2.5">
                            Relevant Entrance Paths
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {activePreview.exams.map((exam) => (
                              <span
                                key={exam}
                                className="font-mono text-[12px] px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-white"
                              >
                                {exam}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 mb-6">
                        <p className="text-[13.5px] text-[#cbd5e1] leading-relaxed">
                          {activePreview.note}
                        </p>
                      </div>

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={handleStart}
                        className="btn-nayo-emerald pl-5 pr-2 py-2 min-h-[44px]"
                      >
                        <span>Run your own 8-step check-in</span>
                        <span className="w-7 h-7 rounded-full bg-white text-[#2563eb] inline-flex items-center justify-center text-xs font-bold" aria-hidden="true">
                          ↗
                        </span>
                      </motion.button>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </section>

          {/* ══ 4. COHESIVE DARK FAQ ════════════════════════════════ */}
          <section id="faq" className="bg-[#050b18] text-white py-20 sm:py-24 px-5 sm:px-8 border-t border-white/10">
            <div className="max-w-[1220px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-4">
                <span className="inline-block px-3 py-1 rounded-full bg-white/[0.06] border border-white/15 text-[#60a5fa] font-mono text-[11px] font-semibold uppercase tracking-wider mb-4">
                  FAQ
                </span>
                <h2 className="font-jakarta font-bold text-[clamp(30px,3.8vw,44px)] leading-[1.08] tracking-[-0.03em] text-white">
                  Questions students actually ask
                </h2>
              </div>

              <div className="lg:col-span-8 border-t border-white/15">
                {FAQ_LIST.map((item, idx) => {
                  const isOpen = openFaq === idx
                  return (
                    <div key={item.q} className="border-b border-white/15">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        className="w-full py-5 text-left flex items-center justify-between gap-4 bg-transparent border-none text-white min-h-[48px]"
                      >
                        <span className="text-[16px] sm:text-[17px] font-semibold">
                          {item.q}
                        </span>
                        <span className="font-mono text-[18px] text-[#60a5fa] shrink-0" aria-hidden="true">
                          {isOpen ? '-' : '+'}
                        </span>
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.22, ease: EASE_EXPO }}
                            className="overflow-hidden"
                          >
                            <p className="pb-5 pr-8 text-[14.5px] text-[#94a3b8] leading-relaxed">
                              {item.a}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>

          {/* ══ 5. CLOSING CTA ══════════════════════════════════════ */}
          <section
            className="text-white py-20 sm:py-24 px-5 sm:px-8 border-t border-white/10"
            style={{
              backgroundColor: '#050b18',
              backgroundImage:
                'radial-gradient(50% 60% at 50% 50%, rgba(37, 99, 235, 0.14) 0%, transparent 72%)'
            }}
          >
            <div className="max-w-[780px] mx-auto text-center">
              <h2 className="font-jakarta font-bold text-[clamp(36px,5vw,60px)] leading-[1.04] tracking-[-0.03em] text-white mb-5">
                Know where you stand before locking your next four years.
              </h2>
              <p className="text-[15.5px] text-[#cbd5e1] max-w-[520px] mx-auto mb-8 leading-relaxed">
                Free for Class 12 students across all Indian streams. Continue with an account or test immediately in Guest Mode.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleStart}
                  className="btn-nayo-emerald pl-6 pr-2.5 py-2 min-h-[48px]"
                >
                  <span>Start your check-in</span>
                  <span className="w-8 h-8 rounded-full bg-white text-[#2563eb] inline-flex items-center justify-center text-xs font-bold" aria-hidden="true">
                    ↗
                  </span>
                </motion.button>
                <a
                  href="https://discord.gg/ANeWgGASWm"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost text-[14px] px-6 py-3 min-h-[48px] hover:border-[#60a5fa]/60"
                >
                  Join student Discord
                </a>
              </div>
            </div>
          </section>
        </main>

        <footer className="bg-[#050b18] border-t border-white/10 py-8 px-5 sm:px-8">
          <div className="max-w-[1220px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[13px] text-[#94a3b8]">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-white">Skope</span>
              <span>Career and college discovery for Class 12 students in India.</span>
            </div>
            <div className="flex items-center gap-5">
              <a href="https://discord.gg/ANeWgGASWm" target="_blank" rel="noopener noreferrer" className="hover:text-white">
                Discord
              </a>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="hover:text-white bg-transparent border-none text-[#94a3b8] text-[13px]"
              >
                Sign in
              </button>
              <span>2026</span>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  )
}
