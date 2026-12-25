import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import html2canvas from 'html2canvas'
import { useAuth, getAuthHeaders } from '../contexts/AuthContext'
import Navbar from '../components/Navbar'
import ChatMessage from '../components/ChatMessage'

const PRINT_STYLES = `
@media print {
  header, nav, .no-print { display: none !important; }
  body { background: #ffffff !important; color: #111111 !important; }
  .print-container { max-width: 100% !important; padding: 0 !important; margin: 0 !important; }
  .print-break-avoid { break-inside: avoid; }
}
`

const TIER_STYLES = {
  famous: { label: 'Aspirational / Famous', bg: 'bg-[#111111] text-white' },
  aspirational: { label: 'Aspirational', bg: 'bg-[#111111] text-white' },
  'mid-tier': { label: 'Solid Mid-Tier', bg: 'bg-[#e8e2da] text-[#111111]' },
  realistic: { label: 'Realistic Fit', bg: 'bg-[#e8e2da] text-[#111111]' },
  'hidden-gem': { label: 'Hidden Gem', bg: 'bg-[#f3cb45] text-[#111111]' },
  unconventional: { label: 'Unconventional', bg: 'bg-[#e0e4fc] text-[#3743b8]' },
  'realistic-safety': { label: 'Realistic Safety', bg: 'bg-[#dcfce7] text-[#15803d]' },
  safe: { label: 'Realistic Safety', bg: 'bg-[#dcfce7] text-[#15803d]' }
}

const COUNSELLOR_STARTERS = [
  {
    id: 'compare',
    title: 'Compare my top 2 colleges honestly',
    subtitle: 'Fees vs placements vs campus reality',
    prompt: 'Compare my top 2 recommended colleges on real placements, ROI, and day-to-day student life.'
  },
  {
    id: 'parents',
    title: 'How do I convince my parents?',
    subtitle: 'Explain the hidden gem options with facts',
    prompt: 'Give me crisp points with real placement numbers so I can explain my hidden gem college choices to my parents.'
  },
  {
    id: 'planb',
    title: 'What if my board marks drop 10%?',
    subtitle: 'Immediate backup plan without panicking',
    prompt: 'If my board marks end up 10% lower than expected, which exact colleges and exams from my list still stay open?'
  }
]

const QUICK_WHATIFS = [
  'What if my board percentage lands around 72% instead of 85%?',
  'What if I strictly cap total annual fees under ₹3 Lakhs/year?',
  'What if I skip engineering completely and pivot to design, product, or business?',
  'What if I take a calculated partial drop to push my entrance percentile?'
]

function CareerCard({ career, index }) {
  return (
    <article className="vintex-card p-6 flex flex-col justify-between gap-5 print-break-avoid">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <span className="font-mono text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#f3efe9] text-[#5c5955]">
            Direction 0{index + 1}
          </span>
          {career.earning_range && (
            <span className="font-mono text-xs font-semibold text-[#111111] bg-[#f3cb45] px-3 py-1 rounded-full">
              {career.earning_range}
            </span>
          )}
        </div>

        <h3 className="font-editorial text-2xl sm:text-3xl text-[#111111] leading-tight mb-2">
          {career.title}
        </h3>
        <p className="text-sm text-[#5c5955] leading-relaxed mb-4">
          {career.why_it_fits}
        </p>

        {Array.isArray(career.entrance_exams) && career.entrance_exams.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {career.entrance_exams.map((ex, i) => (
              <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-[#f8f6f2] border border-black/10 text-[#111111]">
                {ex}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3 pt-4 border-t border-black/10">
        {career.what_nobody_tells_you && (
          <div className="rounded-2xl bg-[#f8f6f2] p-3.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#5c5955] mb-1">
              What Nobody Tells You
            </p>
            <p className="text-xs sm:text-sm text-[#111111] leading-relaxed">
              {career.what_nobody_tells_you}
            </p>
          </div>
        )}

        {career.reality_check && (
          <div className="rounded-2xl bg-[#fef3c7] p-3.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#92400e] mb-1">
              Reality Check
            </p>
            <p className="text-xs sm:text-sm text-[#111111] leading-relaxed">
              {career.reality_check}
            </p>
          </div>
        )}

        {(Array.isArray(career.pros) || Array.isArray(career.cons)) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
            <div>
              <p className="font-semibold text-[#15803d] mb-1">Upside</p>
              <ul className="space-y-1 text-[#5c5955]">
                {(career.pros || []).map((p, idx) => <li key={idx}>+ {p}</li>)}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[#b91c1c] mb-1">Trade-offs</p>
              <ul className="space-y-1 text-[#5c5955]">
                {(career.cons || []).map((c, idx) => <li key={idx}>- {c}</li>)}
              </ul>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}

function CollegeCard({ college, isShortlisted, onToggleShortlist, onAskAI }) {
  const tierKey = college.is_hidden_gem
    ? 'hidden-gem'
    : (college.college_tier || college.classification || 'realistic').toLowerCase()
  const tier = TIER_STYLES[tierKey] || { label: college.type || 'College', bg: 'bg-[#e8e2da] text-[#111111]' }

  return (
    <article className="vintex-card p-6 flex flex-col justify-between gap-4 print-break-avoid">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-[11px] font-semibold px-3 py-1 rounded-full ${tier.bg}`}>
              {tier.label}
            </span>
            {typeof college.match_score === 'number' && (
              <span className="font-mono text-[11px] font-semibold text-[#111111] bg-[#f8f6f2] border border-black/10 px-2.5 py-1 rounded-full">
                {college.match_score}% match
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleShortlist(college)}
            aria-pressed={isShortlisted}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors min-h-[36px] ${
              isShortlisted
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-[#f8f6f2] text-[#111111] border-black/15 hover:border-black/40'
            }`}
          >
            {isShortlisted ? 'Shortlisted' : '+ Shortlist'}
          </button>
        </div>

        <h3 className="font-editorial text-2xl text-[#111111] leading-snug mb-1">
          {college.name}
        </h3>
        <p className="text-xs text-[#5c5955] mb-3">
          {college.location}{college.annual_fee ? ` · ${college.annual_fee}` : ''}
        </p>

        <p className="text-sm text-[#111111] leading-relaxed mb-3">
          {college.why_fits}
        </p>

        {college.eligibilityWarning && (
          <div className="rounded-2xl bg-[#fef2f2] border border-red-200 px-3.5 py-2.5 text-xs text-[#991b1b] mb-3">
            <strong>Guardrail Alert:</strong> {college.eligibilityWarning}
          </div>
        )}

        {college.caution && (
          <p className="text-xs text-[#92400e] bg-[#fef3c7]/60 rounded-2xl px-3.5 py-2.5 mb-3">
            <strong>Watch out:</strong> {college.caution}
          </p>
        )}

        {(college.reddit_verdict || college.internet_verdict) && (
          <div className="rounded-2xl bg-[#f8f6f2] p-3.5 text-xs text-[#5c5955] space-y-1.5">
            {college.reddit_verdict && (
              <p><span className="font-semibold text-[#111111]">Student pulse:</span> {college.reddit_verdict}</p>
            )}
            {college.internet_verdict && (
              <p><span className="font-semibold text-[#111111]">Live check:</span> {college.internet_verdict}</p>
            )}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-black/10 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-[#5c5955]">
          {typeof college.admissionProbability === 'number'
            ? `Est. probability: ${college.admissionProbability}%`
            : college.type || 'Verified'}
        </span>
        <button
          type="button"
          onClick={() => onAskAI(`Tell me the honest reality about ${college.name} in ${college.location} for my profile.`)}
          className="text-xs font-semibold text-[#111111] hover:text-[#4f5de8]"
        >
          Ask AI ↗
        </button>
      </div>
    </article>
  )
}

function SwipeExplorer({ colleges, shortlist, onToggleShortlist, onAskAI }) {
  const [index, setIndex] = useState(0)

  if (!colleges || colleges.length === 0) {
    return (
      <div className="vintex-card p-10 text-center text-sm text-[#5c5955]">
        No colleges available in this view.
      </div>
    )
  }

  const current = colleges[index % colleges.length]
  const isSaved = shortlist.some((item) => item.name === current.name)

  return (
    <div className="max-w-xl mx-auto">
      <div className="mb-3 flex items-center justify-between text-xs text-[#5c5955]">
        <span className="font-mono">Card {(index % colleges.length) + 1} of {colleges.length}</span>
        <span>Focused card view</span>
      </div>

      <CollegeCard
        college={current}
        isShortlisted={isSaved}
        onToggleShortlist={onToggleShortlist}
        onAskAI={onAskAI}
      />

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIndex((prev) => (prev - 1 + colleges.length) % colleges.length)}
          className="btn-pill-soft min-h-[44px]"
        >
          Previous
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isSaved) onToggleShortlist(current)
            setIndex((prev) => (prev + 1) % colleges.length)
          }}
          className="btn-pill-dark min-h-[44px]"
        >
          {isSaved ? 'Next Match →' : 'Shortlist & Next →'}
        </button>
      </div>
    </div>
  )
}

export default function ResultPage() {
  const navigate = useNavigate()
  const { user, setPathReport } = useAuth()
  const exportRef = useRef(null)
  const chatEndRef = useRef(null)

  const [report, setReport] = useState(() => {
    try {
      const raw = sessionStorage.getItem('pathreport')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })

  const [originalReport, setOriginalReport] = useState(null)
  const [activeScenario, setActiveScenario] = useState('')
  const [activeTab, setActiveTab] = useState('overview')
  const [collegeFilter, setCollegeFilter] = useState('all')
  const [swipeMode, setSwipeMode] = useState(false)

  const [shortlist, setShortlist] = useState(() => {
    try {
      const raw = sessionStorage.getItem('skope_shortlist')
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })

  const [brutallyHonest, setBrutallyHonest] = useState(
    () => sessionStorage.getItem('brutally_honest') === 'true'
  )
  const [regenerating, setRegenerating] = useState(false)
  const [whatIfLoading, setWhatIfLoading] = useState(false)
  const [customWhatIf, setCustomWhatIf] = useState('')
  const [showCustomWhatIf, setShowCustomWhatIf] = useState(false)
  const [actionError, setActionError] = useState('')
  const [exporting, setExporting] = useState(false)

  const [chatMessages, setChatMessages] = useState([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)

  useEffect(() => {
    if (!report) navigate('/form')
  }, [report, navigate])

  useEffect(() => {
    sessionStorage.setItem('skope_shortlist', JSON.stringify(shortlist))
  }, [shortlist])

  useEffect(() => {
    if (activeTab === 'counsellor') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [chatMessages, chatLoading, activeTab])

  if (!report) return null

  const firstName = user?.displayName ? user.displayName.split(' ')[0] : 'Student'
  const colleges = Array.isArray(report.colleges) ? report.colleges : []
  const careers = Array.isArray(report.careers) ? report.careers : []
  const courses = Array.isArray(report.recommended_courses) ? report.recommended_courses : []
  const hiddenCourses = Array.isArray(report.hidden_courses) ? report.hidden_courses : []
  const hiddenCareers = Array.isArray(report.hidden_careers) ? report.hidden_careers : []
  const emergingRoles = Array.isArray(report.emerging_roles) ? report.emerging_roles : []
  const hiddenGemsCount = colleges.filter((c) => c.is_hidden_gem).length
  const headlineScore =
    report.confidence_score?.percentage ??
    report.preparedness_reality?.score ??
    76

  const handleToggleShortlist = (college) => {
    setShortlist((prev) => {
      const exists = prev.some((c) => c.name === college.name)
      return exists ? prev.filter((c) => c.name !== college.name) : [...prev, college]
    })
  }

  const sendChat = async (overrideMsg) => {
    const raw = typeof overrideMsg === 'string' ? overrideMsg : chatInput
    const text = raw.trim()
    if (!text || chatLoading) return

    setActiveTab('counsellor')
    setActionError('')
    const nextHistory = [...chatMessages, { role: 'user', content: text }]
    setChatMessages(nextHistory)
    if (typeof overrideMsg !== 'string') setChatInput('')
    setChatLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          message: text,
          pathreport: report,
          history: chatMessages
        })
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Counsellor could not respond right now.')
      }
      const data = await res.json()
      setChatMessages([...nextHistory, { role: 'assistant', content: data.reply || 'No response.' }])
    } catch (err) {
      setActionError(err.message || 'Counsellor chat failed.')
    } finally {
      setChatLoading(false)
    }
  }

  const runWhatIf = async (scenarioText) => {
    const clean = (scenarioText || '').trim()
    if (!clean || whatIfLoading) return

    setWhatIfLoading(true)
    setActionError('')
    try {
      if (!originalReport) setOriginalReport(report)
      const res = await fetch('/api/what-if', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          scenario: clean,
          pathreport: originalReport || report
        })
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Could not simulate this What-If scenario.')
      }
      const simulated = await res.json()
      setReport(simulated)
      setActiveScenario(clean)
      setCustomWhatIf('')
      setShowCustomWhatIf(false)
    } catch (err) {
      setActionError(err.message || 'What-If simulation failed.')
    } finally {
      setWhatIfLoading(false)
    }
  }

  const handleUndoWhatIf = () => {
    if (!originalReport) return
    setReport(originalReport)
    setOriginalReport(null)
    setActiveScenario('')
  }

  const handleToggleBrutallyHonest = async () => {
    if (regenerating) return
    const nextFlag = !brutallyHonest
    setBrutallyHonest(nextFlag)
    sessionStorage.setItem('brutally_honest', String(nextFlag))

    const phase1 = JSON.parse(sessionStorage.getItem('skope_phase1') || '{}')
    const chatHistory = JSON.parse(sessionStorage.getItem('skope_chatHistory') || '[]')
    const preferences = JSON.parse(sessionStorage.getItem('skope_preferences') || 'null')

    if (!phase1?.q1) return

    setRegenerating(true)
    setActionError('')
    try {
      const res = await fetch('/api/generate-report', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          phase1,
          chatHistory,
          preferences: preferences || {
            budget: 'Budget is flexible',
            cities: ['Any city is fine'],
            ai_relevance: 'combine_with_ai'
          },
          brutally_honest: nextFlag
        })
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to regenerate report.')
      }
      const updated = await res.json()
      setReport(updated)
      sessionStorage.setItem('pathreport', JSON.stringify(updated))
      if (setPathReport) setPathReport(updated)
    } catch (err) {
      setActionError(err.message || 'Tone regeneration failed.')
    } finally {
      setRegenerating(false)
    }
  }

  const exportCard = async () => {
    if (!exportRef.current || exporting) return
    setExporting(true)
    try {
      const canvas = await html2canvas(exportRef.current, {
        scale: 2,
        backgroundColor: '#f3efe9'
      })
      const link = document.createElement('a')
      link.download = `skope-pathreport-${firstName.toLowerCase()}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    } catch {
      setActionError('Could not export card image in this browser.')
    } finally {
      setExporting(false)
    }
  }

  const filteredColleges = colleges.filter((col) => {
    if (collegeFilter === 'all') return true
    if (collegeFilter === 'hidden-gem') return Boolean(col.is_hidden_gem)
    if (collegeFilter === 'shortlisted') return shortlist.some((s) => s.name === col.name)
    const tier = (col.college_tier || col.classification || '').toLowerCase()
    return tier === collegeFilter
  })

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'careers', label: `Careers (${careers.length})` },
    { id: 'colleges', label: `Colleges (${colleges.length})` },
    { id: 'courses', label: `Courses (${courses.length + hiddenCourses.length})` },
    { id: 'counsellor', label: 'AI Counsellor' }
  ]

  return (
    <div className="min-h-screen text-[#111111] print-container font-jakarta">
      <style>{PRINT_STYLES}</style>
      <Navbar />

      <div className="max-w-[1260px] mx-auto px-4 sm:px-8 pt-24 pb-20">
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-black/10 no-print">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#111111] text-[#f3cb45] font-mono text-xs font-bold flex items-center justify-center shrink-0">
              {firstName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h1 className="font-editorial text-3xl sm:text-4xl text-[#111111] leading-none">
                Hi, {firstName}!
              </h1>
              <p className="text-xs sm:text-sm text-[#5c5955] mt-1">
                {activeScenario
                  ? `Simulating: ${activeScenario}`
                  : `Today's Blueprint · ${report.archetype?.name || 'Custom Profile'}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeScenario && (
              <button
                type="button"
                onClick={handleUndoWhatIf}
                className="px-4 py-2 rounded-full bg-[#f3cb45] text-xs font-semibold text-[#111111] min-h-[44px]"
              >
                Reset Simulation
              </button>
            )}

            <button
              type="button"
              onClick={exportCard}
              disabled={exporting}
              className="btn-pill-soft text-xs min-h-[44px] disabled:opacity-50"
            >
              {exporting ? 'Exporting...' : 'Export Card'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="btn-pill-soft text-xs min-h-[44px]"
            >
              Print Report
            </button>

            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem('skope_retake_active', 'true')
                sessionStorage.setItem('skope_assessment_started', 'true')
                navigate('/form')
              }}
              className="btn-pill-dark text-xs min-h-[44px]"
            >
              Retake Check-In
            </button>
          </div>
        </header>

        <nav aria-label="Report sections" className="py-5 flex items-center gap-2 overflow-x-auto no-print">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-[#111111] text-white'
                    : 'bg-white border border-black/10 text-[#5c5955] hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </nav>

        {(actionError || regenerating || whatIfLoading) && (
          <div className="mb-6 no-print">
            {(regenerating || whatIfLoading) && (
              <div className="rounded-2xl bg-[#111111] text-white px-5 py-3.5 text-sm flex items-center gap-3">
                <span className="w-4 h-4 rounded-full border-2 border-[#f3cb45] border-t-transparent animate-spin" aria-hidden="true" />
                <span>
                  {whatIfLoading
                    ? 'Recomputing your 15 colleges and career paths...'
                    : 'Rewriting your report tone...'}
                </span>
              </div>
            )}
            {actionError && (
              <div role="alert" className="rounded-2xl bg-[#fef2f2] border border-red-200 px-5 py-3 text-sm text-[#991b1b]">
                {actionError}
              </div>
            )}
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-5">
              <div className="vintex-card p-6">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#e8e2da] mb-5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#4f5de8]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[#111111]">
                    {report.archetype?.name || 'Custom Profile'}
                  </span>
                </div>

                <p className="text-6xl font-semibold tracking-tight text-[#111111] leading-none">
                  {headlineScore}%
                </p>
                <p className="text-xs font-medium text-[#5c5955] mt-1.5">
                  {report.confidence_score
                    ? 'Career direction confidence'
                    : `Preparedness: ${report.preparedness_reality?.label || 'Calibrated'}`}
                </p>

                <p className="text-sm text-[#5c5955] leading-relaxed mt-4">
                  {report.profile_summary}
                </p>
              </div>

              <div className="rounded-[26px] bg-[#f3cb45] text-[#111111] p-6 shadow-md">
                <div className="flex items-center justify-between mb-5">
                  <span className="text-sm font-semibold">Report Activity</span>
                  <span className="px-3 py-1 rounded-full bg-[#4f5de8] text-white font-mono text-[11px] font-semibold">
                    Verified
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <p className="text-3xl font-bold">{colleges.length}</p>
                    <p className="text-xs font-medium text-[#111111]/80">Colleges</p>
                  </div>
                  <div>
                    <p className="text-3xl font-bold">{careers.length}</p>
                    <p className="text-xs font-medium text-[#111111]/80">Paths</p>
                  </div>
                  <div>
                    <p className="text-3xl font-bold">{hiddenGemsCount}</p>
                    <p className="text-xs font-medium text-[#111111]/80">Gems</p>
                  </div>
                </div>
              </div>

              <div className="vintex-card p-6 space-y-4">
                <div>
                  <h2 className="font-mono text-[11px] uppercase tracking-wider text-[#15803d] font-semibold mb-2">
                    Signals Working For You
                  </h2>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#5c5955]">
                    {(report.strengths || []).map((item, idx) => <li key={idx}>• {item}</li>)}
                  </ul>
                </div>

                <div className="pt-3 border-t border-black/10">
                  <h2 className="font-mono text-[11px] uppercase tracking-wider text-[#b91c1c] font-semibold mb-2">
                    Gaps To Close Now
                  </h2>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#5c5955]">
                    {(report.gaps || []).map((item, idx) => <li key={idx}>• {item}</li>)}
                  </ul>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              {/* Central Tilted Reality Mirror Card */}
              <div className="vintex-card p-6 sm:p-7 lg:rotate-[-1deg] hover:rotate-0 transition-transform duration-300">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="text-base font-semibold text-[#111111]">
                    Reality Mirror
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#d63b2f] text-white text-[11px] font-semibold">
                      High Priority
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#f3cb45] text-[#111111] text-[11px] font-semibold">
                      Insight
                    </span>
                  </div>
                </div>

                <h2 className="font-editorial text-2xl sm:text-3xl text-[#111111] leading-snug mb-3">
                  {report.key_insight}
                </h2>
                <p className="text-sm text-[#5c5955] leading-relaxed mb-6">
                  {report.key_perspective}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-black/10">
                  <span className="text-xs text-[#5c5955]">Need deeper clarification?</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('counsellor')}
                    className="btn-pill-dark text-xs min-h-[42px]"
                  >
                    Ask AI to start ↗
                  </button>
                </div>
              </div>

              {careers[0] && (
                <div className="vintex-card p-6">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#dcfce7] text-[#15803d]">
                      #1 Career Fit
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#111111]">
                      {careers[0].earning_range}
                    </span>
                  </div>
                  <h3 className="font-editorial text-2xl text-[#111111] mb-2">{careers[0].title}</h3>
                  <p className="text-sm text-[#5c5955] leading-relaxed mb-4">{careers[0].why_it_fits}</p>
                  <button type="button" onClick={() => setActiveTab('careers')} className="btn-pill-soft text-xs">
                    Inspect all {careers.length} careers ↗
                  </button>
                </div>
              )}

              {colleges[0] && (
                <div className="vintex-card p-6">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#f3cb45] text-[#111111]">
                      Top College Match
                    </span>
                    <span className="font-mono text-xs text-[#5c5955]">{colleges[0].annual_fee}</span>
                  </div>
                  <h3 className="font-editorial text-2xl text-[#111111] mb-1">{colleges[0].name}</h3>
                  <p className="text-xs text-[#5c5955] mb-3">{colleges[0].location}</p>
                  <p className="text-sm text-[#5c5955] leading-relaxed mb-4">{colleges[0].why_fits}</p>
                  <button type="button" onClick={() => setActiveTab('colleges')} className="btn-pill-soft text-xs">
                    Compare all {colleges.length} colleges ↗
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-3 space-y-5 no-print">
              <div className="vintex-card p-5">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="text-sm font-semibold text-[#111111]">Quick What-Ifs</h2>
                  <button
                    type="button"
                    onClick={() => setShowCustomWhatIf((v) => !v)}
                    className="text-xs font-semibold text-[#4f5de8]"
                  >
                    {showCustomWhatIf ? 'Close' : '+ Custom'}
                  </button>
                </div>

                {showCustomWhatIf && (
                  <div className="mb-4 space-y-2">
                    <textarea
                      rows={2}
                      value={customWhatIf}
                      onChange={(e) => setCustomWhatIf(e.target.value)}
                      placeholder="e.g. What if I only apply in Bangalore under ₹4L?"
                      className="w-full rounded-2xl bg-[#f8f6f2] border border-black/15 px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                    <button
                      type="button"
                      onClick={() => runWhatIf(customWhatIf)}
                      disabled={!customWhatIf.trim() || whatIfLoading}
                      className="btn-pill-dark w-full text-xs min-h-[38px] disabled:opacity-45"
                    >
                      Run Scenario
                    </button>
                  </div>
                )}

                <div className="divide-y divide-black/10">
                  {QUICK_WHATIFS.map((scenario, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={whatIfLoading}
                      onClick={() => runWhatIf(scenario)}
                      className="w-full py-3 text-left flex items-center justify-between gap-2 text-xs text-[#5c5955] hover:text-[#111111] transition-colors disabled:opacity-45"
                    >
                      <span className="leading-snug">{scenario}</span>
                      <span aria-hidden="true" className="text-[#111111] shrink-0 text-[10px]">▶</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="vintex-card p-5">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#e0e4fc] text-[#3743b8] text-[10.5px] font-semibold mb-2">
                  Tone Switch
                </span>
                <p className="text-sm font-semibold text-[#111111] mb-1">
                  {brutallyHonest ? 'Brutally Honest: ON' : 'Balanced Reality'}
                </p>
                <p className="text-xs text-[#5c5955] leading-relaxed mb-4">
                  Challenge shaky exam assumptions directly with zero sugarcoating.
                </p>
                <button
                  type="button"
                  onClick={handleToggleBrutallyHonest}
                  disabled={regenerating}
                  className="btn-pill-dark w-full text-xs min-h-[44px] disabled:opacity-45"
                >
                  {brutallyHonest ? 'Switch to Balanced' : 'Enable Brutally Honest'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'careers' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {careers.map((career, i) => <CareerCard key={i} career={career} index={i} />)}
            </div>

            {hiddenCareers.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-editorial text-3xl text-[#111111]">5 Hidden Career Roles</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {hiddenCareers.map((item, idx) => (
                    <div key={idx} className="vintex-card p-5">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <h3 className="font-semibold text-base text-[#111111]">{item.title}</h3>
                        <span className="font-mono text-[11px] bg-[#f3cb45] text-[#111111] px-2.5 py-0.5 rounded-full font-semibold">
                          {item.average_salary}
                        </span>
                      </div>
                      <p className="text-xs text-[#5c5955] leading-relaxed mb-2">{item.what_they_do}</p>
                      <p className="text-xs text-[#111111] leading-relaxed">{item.why_enjoy}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {emergingRoles.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-editorial text-3xl text-[#111111]">Emerging Roles</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {emergingRoles.map((role, idx) => (
                    <div key={idx} className="rounded-[26px] bg-[#111111] text-white p-6">
                      <h3 className="font-editorial text-2xl mb-2">{role.title}</h3>
                      <p className="text-sm text-[#e8e2da] leading-relaxed mb-2">{role.description}</p>
                      <p className="text-xs text-[#f3cb45]">{role.why_relevant}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'colleges' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: `All (${colleges.length})` },
                  { id: 'hidden-gem', label: `Hidden Gems (${hiddenGemsCount})` },
                  { id: 'famous', label: 'Aspirational' },
                  { id: 'mid-tier', label: 'Mid-Tier' },
                  { id: 'unconventional', label: 'Unconventional' },
                  { id: 'realistic-safety', label: 'Safety' },
                  { id: 'shortlisted', label: `Shortlisted (${shortlist.length})` }
                ].map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => setCollegeFilter(flt.id)}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold min-h-[38px] transition-colors ${
                      collegeFilter === flt.id
                        ? 'bg-[#111111] text-white'
                        : 'bg-white border border-black/10 text-[#5c5955] hover:text-[#111111]'
                    }`}
                  >
                    {flt.label}
                  </button>
                ))}
              </div>

              <button type="button" onClick={() => setSwipeMode((v) => !v)} className="btn-pill-soft text-xs min-h-[40px]">
                {swipeMode ? 'Grid View' : 'Card Focus View'}
              </button>
            </div>

            {swipeMode ? (
              <SwipeExplorer
                colleges={filteredColleges}
                shortlist={shortlist}
                onToggleShortlist={handleToggleShortlist}
                onAskAI={sendChat}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredColleges.map((college, idx) => (
                  <CollegeCard
                    key={`${college.name}-${idx}`}
                    college={college}
                    isShortlisted={shortlist.some((s) => s.name === college.name)}
                    onToggleShortlist={handleToggleShortlist}
                    onAskAI={sendChat}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'courses' && (
          <div className="space-y-8">
            <section className="space-y-4">
              <h2 className="font-editorial text-3xl text-[#111111]">
                Recommended Degrees ({courses.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {courses.map((course, idx) => (
                  <div key={idx} className="vintex-card p-5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#e8e2da] text-[#111111]">
                          {course.ai_relevance || 'Future-ready'}
                        </span>
                        <span className="text-xs text-[#5c5955]">{course.duration}</span>
                      </div>
                      <h3 className="font-semibold text-base text-[#111111] mb-1">{course.course_name}</h3>
                      <p className="text-xs text-[#5c5955] mb-2">{course.offered_at}</p>
                    </div>
                    <p className="text-xs sm:text-sm text-[#5c5955] leading-relaxed">{course.why_this_course}</p>
                  </div>
                ))}
              </div>
            </section>

            {hiddenCourses.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-editorial text-3xl text-[#111111]">
                  Niche & High-ROI Courses ({hiddenCourses.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {hiddenCourses.map((item, idx) => (
                    <div key={idx} className="vintex-card p-6 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-[#f3cb45] text-[#111111] font-semibold">
                          {item.field}
                        </span>
                        <span className="font-mono text-xs text-[#111111] font-semibold">{item.starting_salary}</span>
                      </div>
                      <h3 className="font-editorial text-2xl text-[#111111]">{item.course_name}</h3>
                      <p className="text-xs text-[#5c5955]">Offered at: {item.offered_at} · Entry: {item.how_to_enter}</p>
                      <p className="text-xs text-[#5c5955] leading-relaxed">
                        <strong className="text-[#111111]">Why overlooked:</strong> {item.why_nobody_knows}
                      </p>
                      <p className="text-xs text-[#5c5955] leading-relaxed">
                        <strong className="text-[#111111]">Why you:</strong> {item.why_this_student}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'counsellor' && (
          <section className="vintex-card p-5 sm:p-8 flex flex-col min-h-[580px] justify-between">
            {chatMessages.length === 0 ? (
              <div className="flex-1 flex flex-col justify-between py-4">
                <div className="max-w-xl mx-auto text-center my-auto pb-8">
                  <div className="w-11 h-11 rounded-2xl bg-[#111111] text-[#f3cb45] flex items-center justify-center mx-auto mb-4 font-mono text-xs font-bold">
                    Sk
                  </div>
                  <p className="text-sm text-[#5c5955] mb-1">Hi, {firstName}</p>
                  <h2 className="font-editorial text-3xl sm:text-5xl text-[#111111] mb-3">
                    Ask anything about your report.
                  </h2>
                  <p className="text-sm text-[#5c5955] leading-relaxed">
                    Every reply uses your PathReport, real fees, and verified college cutoffs.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                  {COUNSELLOR_STARTERS.map((card, i) => (
                    <button
                      key={card.id}
                      type="button"
                      disabled={chatLoading}
                      onClick={() => sendChat(card.prompt)}
                      className="text-left p-4 rounded-2xl bg-[#f8f6f2] border border-black/10 hover:border-black/30 transition-colors flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#4f5de8]">0{i + 1}</span>
                        <span aria-hidden="true" className="text-xs text-[#5c5955]">↗</span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#111111] mb-1">{card.title}</p>
                        <p className="text-xs text-[#5c5955]">{card.subtitle}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex-1 space-y-4 overflow-y-auto max-h-[440px] pr-1 mb-6">
                {chatMessages.map((msg, idx) => (
                  <ChatMessage
                    key={idx}
                    message={msg}
                    isLatest={idx === chatMessages.length - 1}
                    onType={() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
                  />
                ))}
                {chatLoading && (
                  <div className="flex items-center gap-2 text-xs text-[#5c5955] px-3 py-2">
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-[#111111] border-t-transparent animate-spin" aria-hidden="true" />
                    <span>Checking colleges and cutoffs...</span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setChatMessages([])}
                disabled={chatLoading || chatMessages.length === 0}
                aria-label="Clear chat"
                title="Clear chat"
                className="w-11 h-11 rounded-full bg-[#f8f6f2] border border-black/15 hover:border-black/35 text-[#111111] flex items-center justify-center shrink-0 disabled:opacity-40"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>

              <div className="flex-1 flex items-center gap-2 rounded-full bg-[#f8f6f2] border border-black/15 focus-within:border-[#111111] pl-5 pr-2 py-1.5">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      sendChat()
                    }
                  }}
                  disabled={chatLoading}
                  aria-label="Ask Skope AI Counsellor"
                  placeholder="Ask about fees, cutoffs, or backup colleges..."
                  className="flex-1 bg-transparent text-sm text-[#111111] placeholder-[#78736d] focus:outline-none py-2"
                />

                <button
                  type="button"
                  onClick={() => sendChat()}
                  disabled={!chatInput.trim() || chatLoading}
                  className="btn-pill-dark text-xs sm:text-sm min-h-[42px] disabled:opacity-45"
                >
                  <span>Send</span>
                  <span aria-hidden="true">↗</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      <div
        ref={exportRef}
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 w-[640px] bg-[#f3efe9] text-[#111111] p-8 rounded-3xl"
      >
        <p className="font-mono text-xs uppercase tracking-wider text-[#4f5de8] font-semibold mb-2">
          Skope PathReport · {firstName}
        </p>
        <h2 className="font-editorial text-4xl text-[#111111] mb-3">
          {report.archetype?.name || 'Custom Career Blueprint'}
        </h2>
        <p className="text-sm text-[#5c5955] leading-relaxed mb-6">{report.key_insight}</p>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-white p-4">
            <p className="text-2xl font-bold text-[#111111]">{colleges.length}</p>
            <p className="text-xs text-[#5c5955]">Colleges</p>
          </div>
          <div className="rounded-2xl bg-[#f3cb45] p-4">
            <p className="text-2xl font-bold text-[#111111]">{hiddenGemsCount}</p>
            <p className="text-xs text-[#111111]">Hidden Gems</p>
          </div>
          <div className="rounded-2xl bg-white p-4">
            <p className="text-2xl font-bold text-[#111111]">{headlineScore}%</p>
            <p className="text-xs text-[#5c5955]">Confidence</p>
          </div>
        </div>
      </div>
    </div>
  )
}
