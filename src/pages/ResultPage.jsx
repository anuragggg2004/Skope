import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import html2canvas from 'html2canvas'
import { useAuth, getAuthHeaders } from '../contexts/AuthContext'
import Navbar from '../components/Navbar'
import ChatMessage from '../components/ChatMessage'
import { renderFormattedText } from '../utils/renderFormattedText'

const PRINT_STYLES = `
@media print {
  @page { size: A4; margin: 12mm; }
  header, nav, .no-print { display: none !important; }
  body {
    background: #ffffff !important;
    color: #09090b !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .print-container {
    background: #ffffff !important;
    background-image: none !important;
    max-width: 100% !important;
    padding: 0 !important;
    margin: 0 !important;
    color: #09090b !important;
  }
  .print-break-avoid { break-inside: avoid; page-break-inside: avoid; }
}
`

const TIER_STYLES = {
  famous: { label: 'Aspirational', bg: 'bg-white/15 text-white border border-white/25' },
  aspirational: { label: 'Aspirational', bg: 'bg-white/15 text-white border border-white/25' },
  'mid-tier': { label: 'Solid Mid-Tier', bg: 'bg-[#0f2242] text-[#e2e8f0] border border-white/20' },
  realistic: { label: 'Realistic Fit', bg: 'bg-[#0f2242] text-[#e2e8f0] border border-white/20' },
  'hidden-gem': { label: 'Hidden Gem', bg: 'bg-[#2563eb] text-white font-bold' },
  unconventional: { label: 'Unconventional', bg: 'bg-[#fb923c]/20 text-[#fdba74] border border-[#fb923c]/40' },
  'realistic-safety': { label: 'Realistic Safety', bg: 'bg-[#2563eb]/20 text-[#60a5fa] border border-[#2563eb]/40' },
  safe: { label: 'Realistic Safety', bg: 'bg-[#2563eb]/20 text-[#60a5fa] border border-[#2563eb]/40' }
}

const COUNSELLOR_STARTERS = [
  {
    id: 'compare',
    title: 'Compare my top 2 colleges honestly',
    subtitle: 'Fees vs median placements vs campus reality',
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
    <article className="rounded-[28px] border border-white/15 bg-white/[0.02] p-2.5 flex flex-col print-break-avoid">
      <div
        className="rounded-[20px] border border-white/15 p-6 sm:p-7 flex-1 flex flex-col justify-between gap-5"
        style={{
          background:
            'radial-gradient(80% 60% at 85% 15%, rgba(37, 99, 235, 0.14), rgba(7, 21, 29, 0.96) 75%)'
        }}
      >
        <div className="space-y-3">
          {/* Clean non-overlapping meta badges row */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-wider px-3 py-1 rounded-lg bg-white/[0.08] text-[#f1f5f9] border border-white/15">
              Direction 0{index + 1}
            </span>
            {career.demand_status && (
              <span className="font-mono text-xs px-3 py-1 rounded-lg bg-white/[0.06] text-[#60a5fa] border border-[#2563eb]/35">
                {career.demand_status}
              </span>
            )}
          </div>

          <h3 className="font-jakarta font-bold text-2xl text-white leading-snug tracking-[-0.02em]">
            {career.title}
          </h3>

          {/* Dedicated salary badge row so text NEVER clips or wraps into awkward circles */}
          {career.earning_range && (
            <div className="pt-0.5">
              <span className="inline-block font-mono text-xs sm:text-[13px] font-bold text-white bg-[#2563eb] px-3.5 py-1.5 rounded-xl leading-snug">
                Est. Start: {career.earning_range}
              </span>
            </div>
          )}

          <p className="text-[15px] text-[#f1f5f9] leading-relaxed">
            {career.why_it_fits}
          </p>

          {career.daily_work && (
            <p className="text-[14px] text-[#cbd5e1] leading-relaxed">
              <strong className="text-white">Day-to-day:</strong> {career.daily_work}
            </p>
          )}

          {Array.isArray(career.entrance_exams) && career.entrance_exams.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {career.entrance_exams.map((ex, i) => (
                <span key={i} className="text-[13px] px-3 py-1 rounded-xl bg-white/[0.07] border border-white/15 text-[#e2e8f0]">
                  {ex}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-white/15">
          {career.what_nobody_tells_you && (
            <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#60a5fa] mb-1.5 font-semibold">
                What Nobody Tells You
              </p>
              <p className="text-[14px] text-[#f1f5f9] leading-relaxed">
                {career.what_nobody_tells_you}
              </p>
            </div>
          )}

          {career.reality_check && (
            <div className="rounded-2xl bg-[#fb923c]/12 border border-[#fb923c]/35 p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#fdba74] mb-1.5 font-semibold">
                Reality Check
              </p>
              <p className="text-[14px] text-white leading-relaxed">
                {career.reality_check}
              </p>
            </div>
          )}

          {career.ai_and_automation_impact && (
            <p className="text-[13.5px] text-[#cbd5e1] leading-relaxed">
              <strong className="text-white">AI Shift:</strong> {career.ai_and_automation_impact}
            </p>
          )}

          {(Array.isArray(career.pros) || Array.isArray(career.cons)) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13.5px] pt-1">
              <div>
                <p className="font-semibold text-[#60a5fa] mb-1">Upside</p>
                <ul className="space-y-1 text-[#e2e8f0]">
                  {(career.pros || []).map((p, idx) => <li key={idx}>+ {p}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-[#fca5a5] mb-1">Trade-offs</p>
                <ul className="space-y-1 text-[#e2e8f0]">
                  {(career.cons || []).map((c, idx) => <li key={idx}>- {c}</li>)}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

function CollegeCard({ college, isShortlisted, onToggleShortlist, onAskAI }) {
  const tierKey = college.is_hidden_gem
    ? 'hidden-gem'
    : (college.college_tier || college.classification || 'realistic').toLowerCase()
  const tier = TIER_STYLES[tierKey] || { label: college.type || 'College', bg: 'bg-white/10 text-white' }

  const compatScore = college.student_compatibility_score ?? college.match_score
  const qualityScore = college.college_quality_score

  return (
    <article className="rounded-[28px] border border-white/15 bg-white/[0.02] p-2.5 flex flex-col print-break-avoid">
      <div
        className="rounded-[20px] border border-white/15 p-6 flex-1 flex flex-col justify-between gap-4"
        style={{
          background:
            'radial-gradient(75% 55% at 20% 10%, rgba(37, 99, 235, 0.12), rgba(7, 21, 29, 0.96) 75%)'
        }}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`text-xs font-semibold px-3 py-1 rounded-lg ${tier.bg}`}>
              {tier.label}
            </span>

            <button
              type="button"
              onClick={() => onToggleShortlist(college)}
              aria-pressed={isShortlisted}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors min-h-[38px] ${
                isShortlisted
                  ? 'bg-[#2563eb] text-white border-[#2563eb]'
                  : 'bg-white/[0.06] text-white border-white/20 hover:border-[#60a5fa]'
              }`}
            >
              {isShortlisted ? 'Shortlisted' : '+ Shortlist'}
            </button>
          </div>

          <div>
            <h3 className="font-jakarta font-bold text-xl text-white leading-snug mb-1">
              {college.name}
            </h3>
            <p className="text-[13.5px] text-[#cbd5e1]">
              {college.location}{college.type ? ` · ${college.type}` : ''}
            </p>
            {college.affiliation_accreditation && (
              <p className="font-mono text-[11.5px] text-[#94a3b8] mt-1">
                {college.affiliation_accreditation}
              </p>
            )}
          </div>

          {/* Separated Quality vs Compatibility Score pills */}
          <div className="flex flex-wrap gap-2">
            {typeof compatScore === 'number' && (
              <span className="font-mono text-xs font-bold bg-[#2563eb]/20 border border-[#2563eb]/45 text-[#60a5fa] px-3 py-1 rounded-lg">
                Your Fit: {compatScore}%
              </span>
            )}
            {typeof qualityScore === 'number' && (
              <span className="font-mono text-xs bg-white/[0.07] border border-white/15 text-[#e2e8f0] px-3 py-1 rounded-lg">
                Quality: {qualityScore}/100
              </span>
            )}
            {college.annual_fee && (
              <span className="font-mono text-xs bg-white/[0.07] border border-white/15 text-[#f1f5f9] px-3 py-1 rounded-lg">
                Fee: {college.annual_fee}
              </span>
            )}
          </div>

          <p className="text-[14.5px] text-[#f1f5f9] leading-relaxed">
            {college.why_fits}
          </p>

          {college.placement_summary?.median_package && (
            <div className="rounded-xl bg-white/[0.05] border border-white/10 px-3.5 py-2.5 text-[13px] text-[#e2e8f0]">
              <strong className="text-white">Typical Placement:</strong> {college.placement_summary.median_package}
            </div>
          )}

          {college.eligibilityWarning && (
            <div className="rounded-2xl bg-red-500/12 border border-red-400/35 px-4 py-3 text-[13px] text-red-100 leading-relaxed">
              <strong>Guardrail Alert:</strong> {college.eligibilityWarning}
            </div>
          )}

          {college.caution && (
            <p className="text-[13.5px] text-[#fed7aa] bg-[#fb923c]/12 border border-[#fb923c]/35 rounded-2xl px-4 py-3 leading-relaxed">
              <strong>Watch out:</strong> {college.caution}
            </p>
          )}

          {(college.reddit_verdict || college.internet_verdict) && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 text-[13.5px] text-[#e2e8f0] space-y-2 leading-relaxed">
              {college.reddit_verdict && (
                <p><span className="font-semibold text-white">Student pulse:</span> {college.reddit_verdict}</p>
              )}
              {college.internet_verdict && (
                <p className="text-[#cbd5e1]"><span className="font-semibold text-white">Verification note:</span> {college.internet_verdict}</p>
              )}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-[#cbd5e1]">
            {typeof college.admissionProbability === 'number'
              ? `Est. probability: ${college.admissionProbability}%`
              : college.admission_exam || 'Verified'}
          </span>
          <button
            type="button"
            onClick={() => onAskAI(`Tell me the honest reality about ${college.name} in ${college.location} for my profile.`)}
            className="text-xs font-semibold text-[#60a5fa] hover:text-white transition-colors"
          >
            Ask AI ↗
          </button>
        </div>
      </div>
    </article>
  )
}

function SwipeExplorer({ colleges, shortlist, onToggleShortlist, onAskAI }) {
  const [index, setIndex] = useState(0)

  if (!colleges || colleges.length === 0) {
    return (
      <div className="rounded-[24px] bg-[#0a162c] border border-white/15 p-10 text-center text-base text-[#cbd5e1]">
        No colleges available in this view.
      </div>
    )
  }

  const current = colleges[index % colleges.length]
  const isSaved = shortlist.some((item) => item.name === current.name)

  return (
    <div className="max-w-xl mx-auto">
      <div className="mb-3 flex items-center justify-between text-xs text-[#cbd5e1]">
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
          className="px-5 py-2.5 rounded-full bg-white/[0.06] border border-white/20 text-sm font-semibold text-white hover:border-[#60a5fa] min-h-[44px]"
        >
          Previous
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isSaved) onToggleShortlist(current)
            setIndex((prev) => (prev + 1) % colleges.length)
          }}
          className="btn-nayo-emerald min-h-[44px]"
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
  const upgradeAttemptedRef = useRef(false)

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
  const [collegeViewMode, setCollegeViewMode] = useState('grid') // 'grid' | 'table' | 'focus'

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
  const [upgradingReport, setUpgradingReport] = useState(false)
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

  const triggerReportUpgrade = async (currentReport) => {
    if (!currentReport || upgradingReport) return
    setUpgradingReport(true)
    try {
      const res = await fetch('/api/upgrade-report', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ pathreport: currentReport })
      })
      if (!res.ok) return
      const upgraded = await res.json()
      if (upgraded && Array.isArray(upgraded.colleges)) {
        setReport(upgraded)
        sessionStorage.setItem('pathreport', JSON.stringify(upgraded))
        if (setPathReport) setPathReport(upgraded)
      }
    } catch {
      // Keep displaying existing report smoothly if offline
    } finally {
      setUpgradingReport(false)
    }
  }

  useEffect(() => {
    if (
      report &&
      !upgradeAttemptedRef.current &&
      (!report.final_recommendations || !report.education_roadmap || !report.student_profile)
    ) {
      upgradeAttemptedRef.current = true
      triggerReportUpgrade(report)
    }
  }, [report]) // eslint-disable-line react-hooks/exhaustive-deps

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
  const userInitials = (user?.displayName || user?.email || 'U')
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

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
        backgroundColor: '#050b18'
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
    { id: 'careers', label: `Careers & Roadmap (${careers.length})` },
    { id: 'colleges', label: `Colleges (${colleges.length})` },
    { id: 'courses', label: `Courses (${courses.length + hiddenCourses.length})` },
    { id: 'counsellor', label: 'AI Counsellor' }
  ]

  return (
    <div
      className="min-h-screen text-[#f8fafc] print-container font-jakarta"
      style={{
        backgroundColor: '#050b18',
        backgroundImage:
          'radial-gradient(60% 40% at 50% 0%, rgba(37, 99, 235, 0.14) 0%, transparent 72%)'
      }}
    >
      <style>{PRINT_STYLES}</style>
      <Navbar />

      <div className="max-w-[1260px] mx-auto px-4 sm:px-8 pt-24 pb-20">
        {/* Header Bar */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/15 no-print">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#0a162c] border border-[#2563eb]/45 text-[#60a5fa] font-mono text-sm font-bold flex items-center justify-center shadow-[0_0_16px_rgba(37, 99, 235,0.22)] shrink-0">
              {userInitials}
            </div>
            <div>
              <h1 className="font-jakarta font-bold text-3xl sm:text-4xl text-white leading-none tracking-[-0.03em]">
                Hi, {firstName}.
              </h1>
              <p className="text-sm text-[#cbd5e1] mt-1.5">
                {activeScenario
                  ? `Simulating: ${activeScenario}`
                  : `Your PathReport · ${report.archetype?.name || 'Custom Blueprint'}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeScenario && (
              <button
                type="button"
                onClick={handleUndoWhatIf}
                className="px-4 py-2 rounded-full bg-[#2563eb]/20 border border-[#2563eb]/40 text-xs font-semibold text-[#60a5fa] min-h-[44px]"
              >
                Reset Simulation
              </button>
            )}

            <button
              type="button"
              onClick={exportCard}
              disabled={exporting}
              className="px-4 py-2 rounded-full liquid-glass-pill hover:border-[#60a5fa] text-xs font-semibold text-white min-h-[44px] disabled:opacity-50"
            >
              {exporting ? 'Exporting...' : 'Export Card'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-full liquid-glass-pill hover:border-[#60a5fa] text-xs font-semibold text-white min-h-[44px]"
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
              className="btn-nayo-emerald text-xs min-h-[44px]"
            >
              Retake Check-In ↗
            </button>
          </div>
        </header>

        {/* Tab Bar */}
        <nav aria-label="Report sections" className="py-5 flex items-center gap-2 overflow-x-auto no-print">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all min-h-[44px] ${
                  isActive
                    ? 'bg-gradient-to-r from-[#2563eb] to-[#60a5fa] text-white shadow-lg'
                    : 'liquid-glass-pill text-[#e2e8f0] hover:text-white hover:border-[#60a5fa]/60'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </nav>

        {(actionError || regenerating || whatIfLoading || upgradingReport) && (
          <div className="mb-6 no-print">
            {(regenerating || whatIfLoading || upgradingReport) && (
              <div className="rounded-2xl liquid-glass-card border-[#2563eb]/40 text-white px-5 py-3.5 text-sm flex items-center gap-3">
                <span className="w-4 h-4 rounded-full border-2 border-[#60a5fa] border-t-transparent animate-spin" aria-hidden="true" />
                <span>
                  {upgradingReport
                    ? 'Upgrading your existing PathReport to the modernized 15-part format...'
                    : whatIfLoading
                      ? 'Recomputing your 15 colleges and career paths...'
                      : 'Rewriting your report tone...'}
                </span>
              </div>
            )}
            {actionError && (
              <div role="alert" className="rounded-2xl bg-red-500/15 border border-red-400/35 px-5 py-3 text-sm text-red-100">
                {actionError}
              </div>
            )}
          </div>
        )}

        <div className="no-print">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT COLUMN */}
              <div className="lg:col-span-4 space-y-5">
                <div className="rounded-[28px] border border-white/15 bg-white/[0.02] p-2.5">
                  <div
                    className="rounded-[20px] border border-white/15 p-6"
                    style={{
                      background:
                        'radial-gradient(80% 70% at 80% 10%, rgba(37, 99, 235, 0.2), rgba(7, 21, 29, 0.96) 72%)'
                    }}
                  >
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563eb]/20 border border-[#2563eb]/40 mb-5">
                      <span className="text-xs font-semibold text-[#60a5fa]">
                        {report.archetype?.name || 'Custom Profile'}
                      </span>
                    </div>

                    <p className="text-6xl font-bold tracking-tight text-white leading-none">
                      {headlineScore}%
                    </p>
                    <p className="text-xs sm:text-sm font-medium text-[#cbd5e1] mt-2">
                      {report.confidence_score
                        ? 'Direction Confidence Score'
                        : `Preparedness: ${report.preparedness_reality?.label || 'Calibrated'}`}
                    </p>

                    <p className="text-[15px] text-[#f1f5f9] leading-relaxed mt-4">
                      {report.profile_summary}
                    </p>
                  </div>
                </div>

                {/* Blue & White Report Activity Card */}
                <div className="rounded-[28px] bg-gradient-to-br from-[#1e3a8a] to-[#2563eb] text-white p-6 shadow-xl border border-[#60a5fa]/35">
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-sm font-bold tracking-tight">Report Activity</span>
                    <span className="px-3 py-1 rounded-full bg-white text-[#1d4ed8] font-mono text-[11px] font-bold">
                      Verified
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-white/10 border border-white/20 px-2.5 py-3.5 flex flex-col items-center justify-center text-center">
                      <p className="text-2xl sm:text-3xl font-bold leading-none mb-1.5">{colleges.length}</p>
                      <p className="text-[11.5px] font-semibold text-blue-100 uppercase tracking-wider">Colleges</p>
                    </div>
                    <div className="rounded-2xl bg-white/10 border border-white/20 px-2.5 py-3.5 flex flex-col items-center justify-center text-center">
                      <p className="text-2xl sm:text-3xl font-bold leading-none mb-1.5">{careers.length}</p>
                      <p className="text-[11.5px] font-semibold text-blue-100 uppercase tracking-wider">Paths</p>
                    </div>
                    <div className="rounded-2xl bg-white/10 border border-white/20 px-2.5 py-3.5 flex flex-col items-center justify-center text-center">
                      <p className="text-2xl sm:text-3xl font-bold leading-none mb-1.5">{hiddenGemsCount}</p>
                      <p className="text-[11.5px] font-semibold text-blue-100 uppercase tracking-wider">Gems</p>
                    </div>
                  </div>
                </div>

                {/* Strengths & Gaps */}
                <div className="rounded-[26px] liquid-glass-card p-6 space-y-5">
                  <div>
                    <h2 className="font-mono text-xs uppercase tracking-wider text-[#60a5fa] font-semibold mb-2.5">
                      Signals Working For You
                    </h2>
                    <ul className="space-y-2 text-[14px] text-[#f1f5f9] leading-relaxed">
                      {(report.strengths || []).map((item, idx) => <li key={idx}>• {item}</li>)}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-white/15">
                    <h2 className="font-mono text-xs uppercase tracking-wider text-[#fdba74] font-semibold mb-2.5">
                      Gaps To Close Now
                    </h2>
                    <ul className="space-y-2 text-[14px] text-[#f1f5f9] leading-relaxed">
                      {(report.gaps || []).map((item, idx) => <li key={idx}>• {item}</li>)}
                    </ul>
                  </div>

                  {Array.isArray(report.student_profile?.information_gaps) &&
                    report.student_profile.information_gaps.length > 0 && (
                      <div className="pt-4 border-t border-white/15">
                        <h2 className="font-mono text-xs uppercase tracking-wider text-[#94a3b8] font-semibold mb-2">
                          Missing Details Identified
                        </h2>
                        <ul className="space-y-1.5 text-[13.5px] text-[#cbd5e1] leading-relaxed">
                          {report.student_profile.information_gaps.map((g, i) => <li key={i}>• {g}</li>)}
                        </ul>
                      </div>
                    )}
                </div>
              </div>

              {/* CENTER COLUMN */}
              <div className="lg:col-span-5 space-y-5">
                <div className="rounded-[28px] border border-white/15 bg-white/[0.02] p-2.5">
                  <div
                    className="rounded-[20px] border border-[#2563eb]/35 p-6 sm:p-7"
                    style={{
                      background:
                        'radial-gradient(85% 65% at 75% 10%, rgba(37, 99, 235, 0.22), rgba(7, 21, 29, 0.98) 72%)'
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="font-mono text-xs uppercase tracking-wider text-[#60a5fa] font-semibold">
                        Reality Mirror
                      </span>
                      <span className="px-3 py-1 rounded-full bg-[#2563eb] text-white text-[11px] font-bold">
                        High Priority
                      </span>
                    </div>

                    <h2 className="font-jakarta font-bold text-2xl sm:text-3xl text-white leading-snug mb-3 tracking-[-0.02em]">
                      {report.key_insight}
                    </h2>
                    <div className="text-[15px] text-[#f1f5f9] leading-relaxed mb-6">
                      {renderFormattedText(report.key_perspective)}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
                      <span className="text-xs sm:text-sm text-[#cbd5e1]">Need deeper clarification?</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('counsellor')}
                        className="btn-nayo-emerald text-xs pl-4 pr-2 py-1.5 min-h-[42px]"
                      >
                        <span>Ask AI Counsellor</span>
                        <span className="w-6 h-6 rounded-full bg-white text-[#2563eb] inline-flex items-center justify-center text-[11px] font-bold" aria-hidden="true">
                          ↗
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Final Family Answer + Financial Overview */}
                {report.final_recommendations?.core_answer_for_family && (
                  <div className="rounded-[26px] liquid-glass-card p-6 space-y-3">
                    <span className="font-mono text-xs uppercase tracking-wider text-[#60a5fa] font-semibold">
                      Bottom Line For Student &amp; Family
                    </span>
                    <p className="text-[15px] text-[#f1f5f9] leading-relaxed">
                      {report.final_recommendations.core_answer_for_family}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-[13.5px]">
                      {report.final_recommendations.best_overall_fit && (
                        <div className="rounded-xl bg-white/[0.05] p-3 border border-white/10">
                          <span className="font-semibold text-[#60a5fa] block mb-0.5">Best Overall Fit</span>
                          <span className="text-[#e2e8f0]">{report.final_recommendations.best_overall_fit}</span>
                        </div>
                      )}
                      {report.final_recommendations.best_affordable && (
                        <div className="rounded-xl bg-white/[0.05] p-3 border border-white/10">
                          <span className="font-semibold text-[#60a5fa] block mb-0.5">Best Affordable</span>
                          <span className="text-[#e2e8f0]">{report.final_recommendations.best_affordable}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {report.financial_analysis?.estimated_degree_total && (
                  <div className="rounded-[26px] liquid-glass-card p-6 space-y-2.5">
                    <span className="font-mono text-xs uppercase tracking-wider text-[#60a5fa] font-semibold">
                      Full Degree Cost &amp; Funding Estimate
                    </span>
                    <p className="text-lg font-bold text-white">
                      {report.financial_analysis.estimated_degree_total}
                    </p>
                    <p className="text-[14px] text-[#cbd5e1] leading-relaxed">
                      {report.financial_analysis.funding_and_scholarships}
                    </p>
                    <p className="text-xs text-[#94a3b8]">
                      {report.financial_analysis.realistic_recovery_outlook}
                    </p>
                  </div>
                )}

                {careers[0] && (
                  <div className="rounded-[26px] liquid-glass-card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-semibold px-3 py-1 rounded-lg bg-[#2563eb]/20 border border-[#2563eb]/40 text-[#60a5fa]">
                        #1 Career Fit
                      </span>
                      <span className="font-mono text-xs font-bold text-white bg-[#2563eb] px-3 py-1 rounded-lg">
                        {careers[0].earning_range}
                      </span>
                    </div>
                    <h3 className="font-jakarta font-bold text-2xl text-white mb-2">{careers[0].title}</h3>
                    <p className="text-[15px] text-[#f1f5f9] leading-relaxed mb-4">{careers[0].why_it_fits}</p>
                    <button type="button" onClick={() => setActiveTab('careers')} className="text-sm font-semibold text-[#60a5fa] hover:text-white">
                      Inspect all {careers.length} careers &amp; 4-year roadmap ↗
                    </button>
                  </div>
                )}

                {colleges[0] && (
                  <div className="rounded-[26px] liquid-glass-card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-semibold px-3 py-1 rounded-lg bg-white/10 text-white border border-white/15">
                        Top College Match
                      </span>
                      <span className="font-mono text-xs text-[#e2e8f0]">{colleges[0].annual_fee}</span>
                    </div>
                    <h3 className="font-jakarta font-bold text-2xl text-white mb-1">{colleges[0].name}</h3>
                    <p className="text-sm text-[#cbd5e1] mb-3">{colleges[0].location}</p>
                    <p className="text-[15px] text-[#f1f5f9] leading-relaxed mb-4">{colleges[0].why_fits}</p>
                    <button type="button" onClick={() => setActiveTab('colleges')} className="text-sm font-semibold text-[#60a5fa] hover:text-white">
                      Compare all {colleges.length} colleges ↗
                    </button>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN */}
              <div className="lg:col-span-3 space-y-5 no-print">
                <div className="rounded-[26px] liquid-glass-card p-5">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="text-sm font-bold text-white">Quick What-Ifs</h2>
                    <button
                      type="button"
                      onClick={() => setShowCustomWhatIf((v) => !v)}
                      className="text-xs font-semibold text-[#60a5fa]"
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
                        className="w-full rounded-2xl bg-[#050b18] border border-white/20 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#60a5fa]"
                      />
                      <button
                        type="button"
                        onClick={() => runWhatIf(customWhatIf)}
                        disabled={!customWhatIf.trim() || whatIfLoading}
                        className="btn-nayo-emerald w-full text-xs min-h-[38px] disabled:opacity-45"
                      >
                        Run Scenario
                      </button>
                    </div>
                  )}

                  <div className="divide-y divide-white/15">
                    {QUICK_WHATIFS.map((scenario, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={whatIfLoading}
                        onClick={() => runWhatIf(scenario)}
                        className="w-full py-3.5 text-left flex items-center justify-between gap-2 text-[13.5px] text-[#f1f5f9] hover:text-[#60a5fa] transition-colors disabled:opacity-45"
                      >
                        <span className="leading-snug">{scenario}</span>
                        <span aria-hidden="true" className="text-[#60a5fa] shrink-0 text-xs">▶</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-[26px] liquid-glass-card p-5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#2563eb]/15 border border-[#2563eb]/35 text-[#60a5fa] text-[11px] font-semibold mb-2">
                    Tone Switch
                  </span>
                  <p className="text-base font-bold text-white mb-1">
                    {brutallyHonest ? 'Brutally Honest: ON' : 'Balanced Reality'}
                  </p>
                  <p className="text-[13.5px] text-[#cbd5e1] leading-relaxed mb-4">
                    Challenge shaky exam assumptions directly with zero sugarcoating.
                  </p>
                  <button
                    type="button"
                    onClick={handleToggleBrutallyHonest}
                    disabled={regenerating}
                    className="btn-nayo-emerald w-full text-xs min-h-[44px] disabled:opacity-45"
                  >
                    {brutallyHonest ? 'Switch to Balanced' : 'Enable Brutally Honest'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CAREERS & ROADMAP */}
          {activeTab === 'careers' && (
            <div className="space-y-10">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {careers.map((career, i) => <CareerCard key={i} career={career} index={i} />)}
              </div>

              {report.education_roadmap && (
                <section className="space-y-4">
                  <h2 className="font-jakarta font-bold text-2xl sm:text-3xl text-white">
                    4-Year Personalized Education Roadmap
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {Object.entries(report.education_roadmap).map(([yrKey, yrObj], idx) => (
                      <div key={yrKey} className="rounded-[24px] liquid-glass-card p-5 space-y-2.5">
                        <span className="inline-block font-mono text-xs font-bold px-3 py-1 rounded-lg bg-[#2563eb] text-white">
                          Year 0{idx + 1}
                        </span>
                        <h3 className="font-bold text-base text-white">{yrObj?.focus}</h3>
                        <ul className="space-y-1.5 text-[14px] text-[#e2e8f0] leading-relaxed">
                          {(yrObj?.actions || []).map((act, i) => <li key={i}>• {act}</li>)}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {hiddenCareers.length > 0 && (
                <section className="space-y-4">
                  <h2 className="font-jakarta font-bold text-2xl sm:text-3xl text-white">5 Hidden Career Roles</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {hiddenCareers.map((item, idx) => (
                      <div key={idx} className="rounded-[24px] liquid-glass-card p-6 space-y-3">
                        <h3 className="font-bold text-lg text-white leading-snug">{item.title}</h3>
                        {item.average_salary && (
                          <div>
                            <span className="inline-block font-mono text-xs bg-[#2563eb] text-white px-3 py-1 rounded-lg font-bold">
                              {item.average_salary}
                            </span>
                          </div>
                        )}
                        <p className="text-[14.5px] text-[#f1f5f9] leading-relaxed">{item.what_they_do}</p>
                        <p className="text-[13.5px] text-[#cbd5e1] leading-relaxed">{item.why_enjoy}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {emergingRoles.length > 0 && (
                <section className="space-y-4">
                  <h2 className="font-jakarta font-bold text-2xl sm:text-3xl text-white">Emerging Roles</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {emergingRoles.map((role, idx) => (
                      <div key={idx} className="rounded-[26px] liquid-glass-card border-[#2563eb]/35 p-6 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-jakarta font-bold text-xl text-white">{role.title}</h3>
                          {role.demand_tier && (
                            <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-[#2563eb]/20 text-[#60a5fa]">
                              {role.demand_tier}
                            </span>
                          )}
                        </div>
                        <p className="text-[15px] text-[#f1f5f9] leading-relaxed">{role.description}</p>
                        <p className="text-[13.5px] text-[#60a5fa] leading-relaxed">{role.why_relevant}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {report.future_self?.story && (
                <section className="rounded-[26px] liquid-glass-card p-6 sm:p-8">
                  <span className="font-mono text-xs uppercase tracking-wider text-[#60a5fa] font-semibold">
                    Age 30 Snapshot · {report.future_self.career}
                  </span>
                  <p className="text-[15.5px] text-[#f1f5f9] leading-relaxed mt-3 whitespace-pre-line">
                    {report.future_self.story}
                  </p>
                </section>
              )}
            </div>
          )}

          {/* TAB 3: COLLEGES (Grid / Table / Focus Views) */}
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
                          ? 'bg-[#2563eb] text-white font-bold'
                          : 'liquid-glass-pill text-[#e2e8f0] hover:text-white'
                      }`}
                    >
                      {flt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to="/directory"
                    className="px-3.5 py-2 rounded-full text-xs font-semibold min-h-[38px] inline-flex items-center bg-[#2563eb]/15 border border-[#2563eb]/35 text-[#60a5fa] hover:bg-[#2563eb] hover:text-white transition-colors no-underline"
                  >
                    All-India Explorer ↗
                  </Link>
                  {[
                    { id: 'grid', label: 'Cards' },
                    { id: 'table', label: 'Compare Table' },
                    { id: 'focus', label: 'Focus View' }
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setCollegeViewMode(mode.id)}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold min-h-[38px] transition-colors ${
                        collegeViewMode === mode.id
                          ? 'bg-white text-white font-bold'
                          : 'liquid-glass-pill text-[#cbd5e1] hover:text-white'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {collegeViewMode === 'focus' && (
                <SwipeExplorer
                  colleges={filteredColleges}
                  shortlist={shortlist}
                  onToggleShortlist={handleToggleShortlist}
                  onAskAI={sendChat}
                />
              )}

              {collegeViewMode === 'table' && (
                <div className="rounded-[24px] liquid-glass-card overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                      <tr className="border-b border-white/15 text-xs font-mono uppercase text-[#60a5fa]">
                        <th className="p-4">College</th>
                        <th className="p-4">Type</th>
                        <th className="p-4">Annual Fee</th>
                        <th className="p-4">Quality</th>
                        <th className="p-4">Personal Fit</th>
                        <th className="p-4">Median CTC / Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 text-[14px] text-[#f1f5f9]">
                      {filteredColleges.map((col, idx) => (
                        <tr key={idx} className="hover:bg-white/[0.03]">
                          <td className="p-4 font-semibold text-white">
                            {col.name}
                            <span className="block text-xs font-normal text-[#cbd5e1]">{col.location}</span>
                          </td>
                          <td className="p-4 text-[#cbd5e1]">{col.type || 'Institute'}</td>
                          <td className="p-4 font-mono text-xs">{col.annual_fee}</td>
                          <td className="p-4 font-mono text-xs">{col.college_quality_score ?? '—'}/100</td>
                          <td className="p-4 font-mono text-xs font-bold text-[#60a5fa]">
                            {col.student_compatibility_score ?? col.match_score ?? '—'}%
                          </td>
                          <td className="p-4 text-[13px] text-[#cbd5e1]">
                            {col.placement_summary?.median_package || col.reddit_verdict || 'Verify disclosure'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {collegeViewMode === 'grid' && (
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

          {/* TAB 4: COURSES */}
          {activeTab === 'courses' && (
            <div className="space-y-8">
              <section className="space-y-4">
                <h2 className="font-jakarta font-bold text-2xl sm:text-3xl text-white">
                  Recommended Modern &amp; Core Degrees ({courses.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {courses.map((course, idx) => (
                    <div key={idx} className="rounded-[24px] liquid-glass-card p-6 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs px-3 py-1 rounded-lg bg-[#2563eb]/20 text-[#60a5fa] border border-[#2563eb]/35 font-semibold">
                            {course.ai_relevance || 'Established'}
                          </span>
                          <span className="text-xs font-mono text-[#cbd5e1]">{course.duration}</span>
                        </div>
                        <h3 className="font-bold text-lg text-white leading-snug">{course.course_name}</h3>
                        <p className="text-[13.5px] text-[#cbd5e1]">{course.offered_at}</p>
                        {course.eligibility && (
                          <p className="text-xs text-[#94a3b8]"><strong>Eligibility:</strong> {course.eligibility}</p>
                        )}
                        {course.syllabus_overview && (
                          <p className="text-[13.5px] text-[#e2e8f0] leading-relaxed">{course.syllabus_overview}</p>
                        )}
                      </div>
                      <div className="pt-3 border-t border-white/15 space-y-1.5">
                        <p className="text-[14px] text-[#f1f5f9] leading-relaxed">{course.why_this_course}</p>
                        {course.who_should_reconsider && (
                          <p className="text-xs text-[#fdba74]"><strong>Reconsider if:</strong> {course.who_should_reconsider}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {hiddenCourses.length > 0 && (
                <section className="space-y-4">
                  <h2 className="font-jakarta font-bold text-2xl sm:text-3xl text-white">
                    Niche &amp; Modern Specializations ({hiddenCourses.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {hiddenCourses.map((item, idx) => (
                      <div key={idx} className="rounded-[24px] liquid-glass-card p-6 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs px-3 py-1 rounded-lg bg-[#2563eb] text-white font-bold">
                            {item.field}
                          </span>
                          {item.starting_salary && (
                            <span className="font-mono text-xs px-3 py-1 rounded-lg bg-white/[0.08] border border-white/15 text-[#60a5fa] font-semibold">
                              Start: {item.starting_salary}
                            </span>
                          )}
                        </div>
                        <h3 className="font-jakarta font-bold text-xl text-white leading-snug">{item.course_name}</h3>
                        <p className="text-[13.5px] text-[#cbd5e1]">Offered at: {item.offered_at} · Entry: {item.how_to_enter}</p>
                        <p className="text-[14.5px] text-[#f1f5f9] leading-relaxed">
                          <strong className="text-white">Why overlooked:</strong> {item.why_nobody_knows}
                        </p>
                        <p className="text-[14.5px] text-[#f1f5f9] leading-relaxed">
                          <strong className="text-white">Why you:</strong> {item.why_this_student}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 5: AI COUNSELLOR + METHODOLOGY */}
          {activeTab === 'counsellor' && (
            <div className="space-y-6">
              <section className="rounded-[28px] liquid-glass-card p-5 sm:p-8 flex flex-col min-h-[580px] justify-between">
                {chatMessages.length === 0 ? (
                  <div className="flex-1 flex flex-col justify-between py-4">
                    <div className="max-w-xl mx-auto text-center my-auto pb-8">
                      <div className="w-12 h-12 rounded-2xl bg-[#0f2242] border border-[#2563eb]/45 text-[#60a5fa] flex items-center justify-center mx-auto mb-4 font-mono text-sm font-bold shadow-[0_0_20px_rgba(37, 99, 235,0.2)]">
                        {userInitials}
                      </div>
                      <p className="text-sm text-[#cbd5e1] mb-1">Hi, {firstName}</p>
                      <h2 className="font-jakarta font-bold text-3xl sm:text-4xl text-white mb-3 tracking-[-0.02em]">
                        Ask anything about your report.
                      </h2>
                      <p className="text-sm sm:text-base text-[#cbd5e1] leading-relaxed">
                        Every reply uses your PathReport, real fees, and verified college cutoffs.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-6">
                      {COUNSELLOR_STARTERS.map((card, i) => (
                        <button
                          key={card.id}
                          type="button"
                          disabled={chatLoading}
                          onClick={() => sendChat(card.prompt)}
                          className="text-left p-5 rounded-2xl bg-[#050b18]/80 border border-white/15 hover:border-[#60a5fa] transition-colors flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="font-mono text-xs font-bold text-[#60a5fa]">0{i + 1}</span>
                            <span aria-hidden="true" className="text-xs text-[#cbd5e1]">↗</span>
                          </div>
                          <div>
                            <p className="text-sm font-bold text-white mb-1">{card.title}</p>
                            <p className="text-xs text-[#cbd5e1]">{card.subtitle}</p>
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
                      <div className="flex items-center gap-2 text-xs text-[#cbd5e1] px-3 py-2">
                        <span className="w-3.5 h-3.5 rounded-full border-2 border-[#60a5fa] border-t-transparent animate-spin" aria-hidden="true" />
                        <span>Checking colleges and cutoffs...</span>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setChatMessages([])}
                    disabled={chatLoading || chatMessages.length === 0}
                    aria-label="Clear chat"
                    title="Clear chat"
                    className="btn-nayo-icon w-12 h-12 shrink-0 liquid-glass-pill disabled:opacity-40"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                  </button>

                  <div className="flex-1 flex items-center gap-2 rounded-full liquid-glass-pill focus-within:border-[#60a5fa] pl-5 pr-1.5 py-1.5 min-h-[54px]">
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
                      className="flex-1 bg-transparent text-sm sm:text-base text-white placeholder-[#cbd5e1]/75 focus:outline-none py-2"
                    />

                    <button
                      type="button"
                      onClick={() => sendChat()}
                      disabled={!chatInput.trim() || chatLoading}
                      className="btn-nayo-emerald text-xs sm:text-sm min-h-[44px] disabled:opacity-45"
                    >
                      <span>Send</span>
                      <span aria-hidden="true">↗</span>
                    </button>
                  </div>
                </div>
              </section>

              {report.methodology_and_limitations && (
                <aside className="rounded-[24px] liquid-glass-card p-6 text-[13.5px] text-[#cbd5e1] space-y-2 leading-relaxed">
                  <p className="font-mono text-xs uppercase tracking-wider text-[#60a5fa] font-semibold">
                    Scoring Methodology &amp; Data Limitations
                  </p>
                  <p>{report.methodology_and_limitations.scoring_note}</p>
                  <p className="text-[#94a3b8]">{report.methodology_and_limitations.data_limits}</p>
                </aside>
              )}
            </div>
          )}
        </div>

        {/* EXECUTIVE PRINT / PDF DOSSIER (Rendered cleanly during window.print()) */}
        <section className="hidden print:block font-jakarta text-[#09090b] space-y-6">
          <div className="rounded-2xl bg-[#050b18] text-white p-6 flex items-center justify-between gap-6 print-break-avoid">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#60a5fa] font-bold mb-1">
                SKOPE PATHREPORT · PERSONALISED EDUCATION &amp; CAREER DOSSIER
              </p>
              <h1 className="font-bold text-2xl text-white leading-tight">
                {firstName} · {report.archetype?.name || 'Custom Blueprint'}
              </h1>
              <p className="text-xs text-[#cbd5e1] mt-1">
                {activeScenario ? `Scenario Simulation: ${activeScenario}` : 'Evidence-Grounded · Dual Quality & Fit Scored · Zero Sponsored Ads'}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-3xl font-bold text-[#60a5fa]">{headlineScore}%</div>
              <div className="font-mono text-[10px] uppercase text-[#94a3b8]">Direction Confidence</div>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-4 print-break-avoid">
            <div className="col-span-8 rounded-2xl border border-[#cbd5e1] bg-[#f8fafc] p-5 space-y-3">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#2563eb] text-white font-mono text-[10px] font-bold uppercase">
                Student Profile &amp; Family Summary
              </span>
              <h2 className="text-lg font-bold text-[#09090b] leading-snug">{report.key_insight}</h2>
              <div className="text-xs text-[#334155] leading-relaxed">{renderFormattedText(report.key_perspective, { light: true })}</div>
              <p className="text-xs text-[#09090b] leading-relaxed pt-2 border-t border-[#e2e8f0]">{report.profile_summary}</p>
            </div>

            <div className="col-span-4 rounded-2xl border border-[#cbd5e1] p-4 space-y-3">
              <div>
                <h3 className="font-mono text-[10px] uppercase text-[#065f46] font-bold mb-1">Signals Working</h3>
                <ul className="space-y-1 text-[11px] text-[#334155]">
                  {(report.strengths || []).slice(0, 4).map((s, idx) => <li key={idx}>• {s}</li>)}
                </ul>
              </div>
              <div className="pt-2 border-t border-[#e2e8f0]">
                <h3 className="font-mono text-[10px] uppercase text-[#991b1b] font-bold mb-1">Gaps To Close</h3>
                <ul className="space-y-1 text-[11px] text-[#334155]">
                  {(report.gaps || []).slice(0, 4).map((g, idx) => <li key={idx}>• {g}</li>)}
                </ul>
              </div>
            </div>
          </div>

          {/* 3 Career Directions */}
          <div className="space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider font-bold text-white border-b border-[#cbd5e1] pb-1">
              Career Compatibility Analysis ({careers.length})
            </h2>
            <div className="grid grid-cols-3 gap-3">
              {careers.map((c, idx) => (
                <div key={idx} className="rounded-xl border border-[#cbd5e1] p-3.5 space-y-2 print-break-avoid">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold text-[#065f46]">0{idx + 1}</span>
                    {c.earning_range && (
                      <span className="font-mono text-[10px] font-bold bg-[#d1fae5] text-[#065f46] px-2 py-0.5 rounded-md">
                        {c.earning_range}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-[#09090b]">{c.title}</h3>
                  <p className="text-[11px] text-[#334155] leading-snug">{c.why_it_fits}</p>
                  {c.reality_check && (
                    <p className="text-[10.5px] text-[#92400e] bg-[#fef3c7] rounded-lg p-2">
                      <strong>Reality:</strong> {c.reality_check}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 15 Colleges Matrix */}
          <div className="space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider font-bold text-white border-b border-[#cbd5e1] pb-1">
              Curated 15-College Portfolio ({colleges.length})
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {colleges.map((col, idx) => (
                <div key={idx} className="rounded-xl border border-[#cbd5e1] p-3.5 space-y-1.5 print-break-avoid">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-xs text-[#09090b]">{col.name}</span>
                    <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#f1f5f9] text-[#09090b]">
                      {col.is_hidden_gem ? 'Hidden Gem' : (col.college_tier || col.classification || 'Match')}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#475569]">
                    {col.location}{col.annual_fee ? ` · ${col.annual_fee}` : ''}
                    {typeof col.student_compatibility_score === 'number'
                      ? ` · Fit ${col.student_compatibility_score}% / Quality ${col.college_quality_score ?? '—'}`
                      : ''}
                  </p>
                  <p className="text-[11px] text-[#09090b] leading-snug">{col.why_fits}</p>
                  {col.caution && (
                    <p className="text-[10px] text-[#991b1b]"><strong>Watch out:</strong> {col.caution}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Roadmap & Final Recommendation */}
          {report.final_recommendations?.core_answer_for_family && (
            <div className="rounded-2xl border border-[#cbd5e1] bg-[#f8fafc] p-4 space-y-2 print-break-avoid">
              <h2 className="font-mono text-[11px] uppercase tracking-wider font-bold text-[#065f46]">
                Final Family Recommendation &amp; Methodology
              </h2>
              <p className="text-xs text-[#09090b] leading-relaxed">{report.final_recommendations.core_answer_for_family}</p>
              {report.methodology_and_limitations?.data_limits && (
                <p className="text-[10.5px] text-[#475569]">{report.methodology_and_limitations.data_limits}</p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Export Share Card Target */}
      <div
        ref={exportRef}
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 w-[640px] bg-[#050b18] text-white p-8 rounded-3xl"
      >
        <p className="font-mono text-xs uppercase tracking-wider text-[#60a5fa] font-semibold mb-2">
          Skope PathReport · {firstName}
        </p>
        <h2 className="font-jakarta font-bold text-3xl text-white mb-3">
          {report.archetype?.name || 'Custom Career Blueprint'}
        </h2>
        <p className="text-sm text-[#cbd5e1] leading-relaxed mb-6">{report.key_insight}</p>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-[#0a162c] p-4 border border-white/15">
            <p className="text-2xl font-bold text-[#60a5fa]">{colleges.length}</p>
            <p className="text-xs text-[#cbd5e1]">Colleges</p>
          </div>
          <div className="rounded-2xl bg-[#2563eb] p-4 text-white">
            <p className="text-2xl font-bold">{hiddenGemsCount}</p>
            <p className="text-xs font-semibold">Hidden Gems</p>
          </div>
          <div className="rounded-2xl bg-[#0a162c] p-4 border border-white/15">
            <p className="text-2xl font-bold text-[#60a5fa]">{headlineScore}%</p>
            <p className="text-xs text-[#cbd5e1]">Confidence</p>
          </div>
        </div>
      </div>
    </div>
  )
}
