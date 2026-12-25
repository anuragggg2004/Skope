import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth, getStoredToken, getAuthHeaders } from '../contexts/AuthContext'
import Navbar from '../components/Navbar'

const BUDGET_OPTIONS = [
  { label: 'Under ₹1 Lakh/year', value: 'under_1l' },
  { label: '₹1 to 3 Lakhs/year', value: '1l_3l' },
  { label: '₹3 to 5 Lakhs/year', value: '3l_5l' },
  { label: '₹5 to 10 Lakhs/year', value: '5l_10l' },
  { label: '₹10 to 20 Lakhs/year', value: '10l_20l' },
  { label: '₹20 Lakhs+/year', value: '20l_plus' },
  { label: 'Budget is flexible', value: 'flexible' },
]

const POPULAR_CITIES = [
  'Delhi/NCR', 'Mumbai', 'Bangalore', 'Hyderabad', 'Chennai',
  'Pune', 'Kolkata', 'Ahmedabad', 'Jaipur', 'Chandigarh',
  'Lucknow', 'Bhopal', 'Kota', 'Manipal', 'Pilani',
  'Any city is fine'
]

const AI_OPTIONS = [
  { value: 'very_important', label: 'Very important: I want a career AI cannot easily replace' },
  { value: 'combine_with_ai', label: 'Combine my field with software or AI tools' },
  { value: 'somewhat', label: 'Somewhat: I will adapt as the market shifts' },
  { value: 'not_worried', label: 'Not worried: I am optimizing for domain mastery' },
]

const LOADING_STEPS = [
  'Reviewing your diagnostic answers',
  'Filtering colleges to your budget and cities',
  'Checking board and entrance eligibility guardrails',
  'Cross-referencing hidden gems and niche courses',
  'Assembling your PathReport'
]

export default function PreferencesPage() {
  const navigate = useNavigate()
  const { user, setPathReport } = useAuth()
  const [budget, setBudget] = useState('')
  const [selectedCities, setSelectedCities] = useState([])
  const [customCity, setCustomCity] = useState('')
  const [aiRelevance, setAiRelevance] = useState('')
  const [additionalNote, setAdditionalNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [loadingStepsProgress, setLoadingStepsProgress] = useState([0, 0, 0, 0, 0])
  const [currentStepIndex, setCurrentStepIndex] = useState(0)

  useEffect(() => {
    const phase1 = sessionStorage.getItem('skope_phase1')
    if (!phase1) navigate('/form')
  }, [navigate])

  const toggleCity = (city) => {
    if (city === 'Any city is fine') {
      setSelectedCities((prev) => (prev.includes(city) ? [] : ['Any city is fine']))
      return
    }
    setSelectedCities((prev) => {
      const filtered = prev.filter((c) => c !== 'Any city is fine')
      return filtered.includes(city)
        ? filtered.filter((c) => c !== city)
        : [...filtered, city]
    })
  }

  const addCustomCity = () => {
    const trimmed = customCity.trim()
    if (trimmed && !selectedCities.includes(trimmed)) {
      setSelectedCities((prev) => [...prev.filter((c) => c !== 'Any city is fine'), trimmed])
      setCustomCity('')
    }
  }

  const handleSubmit = async () => {
    if (!budget) {
      setError('Select an annual budget range.')
      return
    }
    if (selectedCities.length === 0) {
      setError('Select at least one city preference.')
      return
    }
    if (!aiRelevance) {
      setError('Select your AI-era course preference.')
      return
    }

    setLoading(true)
    setError('')
    setLoadingStepsProgress([0, 0, 0, 0, 0])
    setCurrentStepIndex(0)

    let currentStep = 0
    const progressArr = [0, 0, 0, 0, 0]
    let apiResultReceived = false
    let apiResultData = null
    let apiError = null

    const brutally_honest = sessionStorage.getItem('brutally_honest') === 'true'
    const phase1 = JSON.parse(sessionStorage.getItem('skope_phase1') || '{}')
    const chatHistory = JSON.parse(sessionStorage.getItem('skope_chatHistory') || '[]')

    const preferences = {
      budget: BUDGET_OPTIONS.find((b) => b.value === budget)?.label || budget,
      cities: selectedCities,
      ai_relevance: aiRelevance,
      additional_note: additionalNote
    }

    fetch('/api/generate-report', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ phase1, chatHistory, preferences, brutally_honest })
    })
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}))
          throw new Error(errData.error || 'Failed to generate report.')
        }
        return res.json()
      })
      .then((data) => {
        apiResultData = data
        apiResultReceived = true
      })
      .catch((err) => {
        apiError = err
        apiResultReceived = true
      })

    const finish = (data, err) => {
      setLoading(false)
      if (err) {
        setError(err.message)
        return
      }
      sessionStorage.setItem('pathreport', JSON.stringify(data))
      sessionStorage.setItem('skope_preferences', JSON.stringify(preferences))
      if (setPathReport) setPathReport(data)

      if (user && !user.isAnonymous) {
        const token = getStoredToken()
        if (token) {
          fetch('/api/save-report', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              userId: user.uid,
              email: user.email,
              reportData: data
            })
          }).catch((e) => console.error('Background report save failed:', e))
        }
      }
      navigate('/result')
    }

    const interval = setInterval(() => {
      const inc = apiResultReceived ? 50 : 12
      if (currentStep < 5) {
        progressArr[currentStep] += inc
        if (progressArr[currentStep] >= 100) {
          progressArr[currentStep] = 100
          if (currentStep < 4) {
            currentStep += 1
            setCurrentStepIndex(currentStep)
          } else if (apiResultReceived) {
            clearInterval(interval)
            finish(apiResultData, apiError)
          } else {
            progressArr[4] = 99
          }
        }
        setLoadingStepsProgress([...progressArr])
      } else if (apiResultReceived) {
        clearInterval(interval)
        finish(apiResultData, apiError)
      }
    }, 100)
  }

  return (
    <div className="min-h-screen bg-[#111214] text-[#f8f8f6] font-jakarta pt-20 pb-16">
      <Navbar />

      <main id="main-content" className="max-w-[680px] mx-auto px-5 pt-8">
        <p className="font-mono text-[11px] uppercase tracking-wider text-[#f59e0b] mb-2">
          Final Step
        </p>
        <h1 className="font-editorial text-[42px] sm:text-[50px] leading-none text-white mb-3 font-normal">
          Set your real constraints.
        </h1>
        <p className="text-[14.5px] text-[#b4b7bf] leading-relaxed mb-10">
          These filters ensure every college and degree in your PathReport fits your family budget and location boundaries.
        </p>

        {/* Q1 Budget */}
        <fieldset className="mb-9">
          <legend className="text-[15px] font-semibold text-white mb-3">
            Annual education budget (tuition + hostel + living)
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {BUDGET_OPTIONS.map((opt) => {
              const selected = budget === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setBudget(opt.value)}
                  className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-left text-[13.5px] transition-colors ${
                    selected
                      ? 'bg-[#22252b] border-[#d97706] text-white font-semibold'
                      : 'bg-[#191b1f] border-white/10 text-[#b4b7bf] hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        {/* Q2 Cities */}
        <div className="mb-9">
          <label htmlFor="add-city-input" className="block text-[15px] font-semibold text-white mb-3">
            Cities you are open to studying in
          </label>
          <div className="flex flex-wrap gap-2 mb-3">
            {[
              ...POPULAR_CITIES,
              ...selectedCities.filter((c) => !POPULAR_CITIES.includes(c))
            ].map((city) => {
              const active = selectedCities.includes(city)
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => toggleCity(city)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full border text-[12.5px] transition-colors ${
                    active
                      ? 'bg-white text-[#111214] border-white font-semibold'
                      : 'bg-[#191b1f] border-white/10 text-[#b4b7bf] hover:border-white/30'
                  }`}
                >
                  {city}
                </button>
              )
            })}
          </div>

          <div className="flex gap-2">
            <input
              id="add-city-input"
              type="text"
              value={customCity}
              onChange={(e) => setCustomCity(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCustomCity()}
              placeholder="Add another city..."
              className="flex-1 bg-[#191b1f] border border-white/15 rounded-xl px-4 py-2.5 text-[13.5px] text-white outline-none focus:border-[#d97706] placeholder:text-[#71717a]"
            />
            <button
              type="button"
              onClick={addCustomCity}
              className="min-h-[44px] px-4 rounded-xl bg-[#191b1f] border border-white/15 text-[13px] font-medium text-white hover:border-white/35"
            >
              Add
            </button>
          </div>
        </div>

        {/* Q3 AI Relevance */}
        <fieldset className="mb-9">
          <legend className="text-[15px] font-semibold text-white mb-3">
            How much should your degree prioritize AI-era relevance?
          </legend>
          <div className="space-y-2">
            {AI_OPTIONS.map((opt) => {
              const active = aiRelevance === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAiRelevance(opt.value)}
                  className={`w-full min-h-[44px] px-4 py-3 rounded-xl border text-left text-[13.5px] transition-colors ${
                    active
                      ? 'bg-[#22252b] border-[#d97706] text-white font-semibold'
                      : 'bg-[#191b1f] border-white/10 text-[#b4b7bf] hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        {/* Q4 Additional Note */}
        <div className="mb-8">
          <label htmlFor="additional-note-input" className="block text-[15px] font-semibold text-white mb-2">
            Anything else we should factor in? <span className="text-[#b4b7bf] font-normal">(optional)</span>
          </label>
          <textarea
            id="additional-note-input"
            rows={2}
            value={additionalNote}
            onChange={(e) => setAdditionalNote(e.target.value)}
            placeholder="e.g. Scholarship constraints, parents prefer government colleges, planning drop year..."
            className="w-full bg-[#191b1f] border border-white/15 rounded-xl px-4 py-3 text-[14px] text-white outline-none focus:border-[#d97706] placeholder:text-[#71717a]"
          />
        </div>

        {error && (
          <div role="alert" className="mb-5 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-[13px] text-[#f87171]">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={loading}
          className="w-full min-h-[48px] btn-pill-light text-[14.5px] font-semibold disabled:opacity-45"
        >
          Generate My PathReport
        </button>
      </main>

      {/* Progress Overlay */}
      {loading && (
        <div role="status" aria-live="polite" className="fixed inset-0 z-50 bg-[#111214]/95 flex items-center justify-center p-5">
          <div className="max-w-[460px] w-full rounded-2xl bg-[#191b1f] border border-white/15 p-7">
            <h2 className="font-editorial text-[32px] leading-tight text-white mb-1 font-normal">
              Building your PathReport
            </h2>
            <p className="text-[13px] text-[#b4b7bf] mb-6">
              Checking marks, budget filters, and live college sentiment.
            </p>

            <div className="space-y-4">
              {LOADING_STEPS.map((label, idx) => {
                const pct = loadingStepsProgress[idx]
                const done = idx < currentStepIndex || pct === 100
                const active = idx === currentStepIndex && pct < 100
                return (
                  <div key={label}>
                    <div className="flex justify-between text-[12.5px] mb-1.5">
                      <span className={done ? 'text-[#2563eb]' : active ? 'text-white font-medium' : 'text-[#71717a]'}>
                        {label}
                      </span>
                      <span className="font-mono text-[11px] text-[#b4b7bf]">{pct}%</span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all duration-150 rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: done ? '#2563eb' : '#d97706'
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
