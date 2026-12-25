import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { renderFormattedText } from '../utils/renderFormattedText'

export default function DirectoryPage() {
  const [activeTab, setActiveTab] = useState('colleges')
  const [meta, setMeta] = useState({
    totalInstitutions: 0,
    totalCurated: 0,
    totalCourses: 0,
    states: [],
    districtsByState: {},
    streams: []
  })

  // Colleges search & filter state
  const [q, setQ] = useState('')
  const [stateFilter, setStateFilter] = useState('all')
  const [districtFilter, setDistrictFilter] = useState('all')
  const [kindFilter, setKindFilter] = useState('all')
  const [localityFilter, setLocalityFilter] = useState('all')
  const [curatedOnly, setCuratedOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [colleges, setColleges] = useState([])
  const [totalColleges, setTotalColleges] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loadingColleges, setLoadingColleges] = useState(true)

  // Live Web Review drawer/modal per college
  const [reviewTarget, setReviewTarget] = useState(null)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewText, setReviewText] = useState('')

  // Courses search & filter state
  const [courseQ, setCourseQ] = useState('')
  const [streamFilter, setStreamFilter] = useState('all')
  const [courses, setCourses] = useState([])
  const [loadingCourses, setLoadingCourses] = useState(false)

  useEffect(() => {
    fetch('/api/directory/meta')
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setMeta({
            totalInstitutions: d.totalInstitutions || 0,
            totalCurated: d.totalCurated || 0,
            totalCourses: d.totalCourses || 0,
            states: d.states || [],
            districtsByState: d.districtsByState || {},
            streams: d.streams || []
          })
        }
      })
      .catch(() => {})
  }, [])

  const fetchColleges = useCallback(async () => {
    setLoadingColleges(true)
    try {
      const params = new URLSearchParams({
        q,
        state: stateFilter,
        district: districtFilter,
        kind: kindFilter,
        locality: localityFilter,
        curatedOnly: curatedOnly ? 'true' : 'false',
        page: String(page),
        limit: '24'
      })
      const r = await fetch(`/api/directory/colleges?${params}`)
      const d = await r.json()
      if (d.success) {
        setColleges(d.colleges || [])
        setTotalColleges(d.total || 0)
        setTotalPages(d.totalPages || 1)
      }
    } catch {
      setColleges([])
    } finally {
      setLoadingColleges(false)
    }
  }, [q, stateFilter, districtFilter, kindFilter, localityFilter, curatedOnly, page])

  useEffect(() => {
    const timer = setTimeout(fetchColleges, 180)
    return () => clearTimeout(timer)
  }, [fetchColleges])

  const fetchCourses = useCallback(async () => {
    setLoadingCourses(true)
    try {
      const params = new URLSearchParams({ q: courseQ, stream: streamFilter })
      const r = await fetch(`/api/directory/courses?${params}`)
      const d = await r.json()
      if (d.success) setCourses(d.courses || [])
    } catch {
      setCourses([])
    } finally {
      setLoadingCourses(false)
    }
  }, [courseQ, streamFilter])

  useEffect(() => {
    if (activeTab === 'courses') {
      const timer = setTimeout(fetchCourses, 140)
      return () => clearTimeout(timer)
    }
  }, [activeTab, fetchCourses])

  const openPublicReviews = async (col) => {
    setReviewTarget(col)
    setReviewText('')
    setReviewLoading(true)
    try {
      const r = await fetch('/api/directory/college-reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collegeName: col.name,
          location: `${col.district}, ${col.state}`
        })
      })
      const d = await r.json()
      if (d.success && d.summary) {
        setReviewText(d.summary)
      } else {
        setReviewText(d.error || 'Live review lookup is currently unavailable.')
      }
    } catch {
      setReviewText('Could not reach live review search right now. Try again shortly.')
    } finally {
      setReviewLoading(false)
    }
  }

  const availableDistricts =
    stateFilter !== 'all' ? meta.districtsByState[stateFilter] || [] : []

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-[#0f172a] font-jakarta">
      <Navbar />

      <main className="max-w-[1220px] mx-auto px-5 sm:px-8 pt-24 pb-20">
        {/* Header Banner — Blue & White Theme */}
        <section className="mb-8 rounded-3xl bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#2563eb] text-white border border-[#3b82f6]/30 shadow-[0_20px_50px_-20px_rgba(37,99,235,0.45)] p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/25 px-3.5 py-1 text-[11.5px] font-mono uppercase tracking-wider text-white mb-3">
                All-India Higher Education Index
              </div>
              <h1 className="font-jakarta text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-white">
                Every College &amp; Course Across India
              </h1>
              <p className="text-[14.5px] text-blue-100 mt-2 max-w-2xl leading-relaxed">
                Search AISHE-registered universities, city institutions, and rural/district colleges nationwide, plus modern 2026 degree pathways and live public student reviews.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0">
              <div className="rounded-2xl bg-white text-[#0f172a] shadow-sm px-4 py-3 text-center">
                <div className="font-mono text-xl sm:text-2xl font-bold text-[#2563eb]">
                  {meta.totalInstitutions.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-[#475569] font-semibold uppercase tracking-wider mt-0.5">
                  AISHE Colleges
                </div>
              </div>
              <div className="rounded-2xl bg-white text-[#0f172a] shadow-sm px-4 py-3 text-center">
                <div className="font-mono text-xl sm:text-2xl font-bold text-[#1e3a8a]">
                  {meta.totalCurated}
                </div>
                <div className="text-[11px] text-[#475569] font-semibold uppercase tracking-wider mt-0.5">
                  Deep Profiles
                </div>
              </div>
              <div className="rounded-2xl bg-white text-[#0f172a] shadow-sm px-4 py-3 text-center">
                <div className="font-mono text-xl sm:text-2xl font-bold text-[#2563eb]">
                  {meta.totalCourses}
                </div>
                <div className="text-[11px] text-[#475569] font-semibold uppercase tracking-wider mt-0.5">
                  Course Tracks
                </div>
              </div>
            </div>
          </div>

          {/* Switcher Tabs */}
          <div className="flex flex-wrap items-center gap-2.5 mt-6 pt-5 border-t border-white/15">
            <button
              type="button"
              onClick={() => setActiveTab('colleges')}
              className={`min-h-[42px] px-5 py-2 rounded-full text-[13.5px] font-semibold transition-all ${
                activeTab === 'colleges'
                  ? 'bg-white text-[#1d4ed8] shadow-md'
                  : 'bg-white/10 text-white border border-white/25 hover:bg-white/20'
              }`}
            >
              Institutions ({meta.totalInstitutions.toLocaleString('en-IN')})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('courses')}
              className={`min-h-[42px] px-5 py-2 rounded-full text-[13.5px] font-semibold transition-all ${
                activeTab === 'courses'
                  ? 'bg-white text-[#1d4ed8] shadow-md'
                  : 'bg-white/10 text-white border border-white/25 hover:bg-white/20'
              }`}
            >
              Indian Courses Catalog ({meta.totalCourses} Tracks)
            </button>
            <Link
              to="/form"
              className="ml-auto inline-flex items-center gap-2.5 rounded-full bg-white text-[#1e3a8a] font-bold text-[12.5px] pl-4 pr-2.5 py-1.5 min-h-[42px] shadow-md hover:bg-blue-50 transition-colors no-underline"
            >
              <span>Get Personal PathReport</span>
              <span className="w-6 h-6 rounded-full bg-[#2563eb] text-white inline-flex items-center justify-center text-[11px] font-bold" aria-hidden="true">
                ↗
              </span>
            </Link>
          </div>
        </section>

        {activeTab === 'colleges' ? (
          <>
            {/* Search & Regional Filter Bar */}
            <section className="mb-6 rounded-2xl bg-white border border-[#dbeafe] shadow-sm p-4 sm:p-5 space-y-3.5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-5">
                  <label htmlFor="dir-search" className="sr-only">Search colleges, districts, or AISHE codes</label>
                  <input
                    id="dir-search"
                    type="text"
                    value={q}
                    onChange={(e) => { setQ(e.target.value); setPage(1) }}
                    placeholder="Search college name, city, district, or AISHE code (e.g. U-0100)..."
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-[#0f172a] placeholder:text-[#64748b] text-[13.5px] outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                  />
                </div>
                <div className="md:col-span-3">
                  <label htmlFor="dir-state" className="sr-only">Filter by State or UT</label>
                  <select
                    id="dir-state"
                    value={stateFilter}
                    onChange={(e) => { setStateFilter(e.target.value); setDistrictFilter('all'); setPage(1) }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-[#0f172a] text-[13.5px] outline-none focus:border-[#2563eb]"
                  >
                    <option value="all">All 36 States &amp; UTs</option>
                    {meta.states.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="dir-district" className="sr-only">Filter by District</label>
                  <select
                    id="dir-district"
                    value={districtFilter}
                    disabled={stateFilter === 'all'}
                    onChange={(e) => { setDistrictFilter(e.target.value); setPage(1) }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-[#0f172a] text-[13.5px] outline-none focus:border-[#2563eb] disabled:opacity-50"
                  >
                    <option value="all">{stateFilter === 'all' ? 'State first...' : 'All Districts'}</option>
                    {availableDistricts.map((dist) => (
                      <option key={dist} value={dist}>{dist}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="dir-kind" className="sr-only">Institution Type</label>
                  <select
                    id="dir-kind"
                    value={kindFilter}
                    onChange={(e) => { setKindFilter(e.target.value); setPage(1) }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-[#0f172a] text-[13.5px] outline-none focus:border-[#2563eb]"
                  >
                    <option value="all">All Types</option>
                    <option value="U">Universities / INIs</option>
                    <option value="C">Colleges</option>
                    <option value="S">Standalone Inst.</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'all', label: 'All Regions' },
                    { id: 'metro', label: 'Metro Cities' },
                    { id: 'regional', label: 'District & Rural Blocks' }
                  ].map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => { setLocalityFilter(loc.id); setPage(1) }}
                      className={`px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                        localityFilter === loc.id
                          ? 'bg-[#2563eb] text-white'
                          : 'bg-[#eff6ff] text-[#1e40af] border border-[#bfdbfe] hover:bg-[#dbeafe]'
                      }`}
                    >
                      {loc.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => { setCuratedOnly((v) => !v); setPage(1) }}
                    className={`px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                      curatedOnly
                        ? 'bg-[#1e3a8a] text-white'
                        : 'bg-[#f8fafc] text-[#334155] border border-[#cbd5e1] hover:border-[#2563eb]'
                    }`}
                  >
                    Verified Fees &amp; Reddit Verdict Only
                  </button>
                </div>

                <div className="font-mono text-[12px] text-[#475569]">
                  Showing <span className="text-[#0f172a] font-bold">{totalColleges.toLocaleString('en-IN')}</span> matching institutions
                </div>
              </div>
            </section>

            {/* Results Grid */}
            {loadingColleges ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-48 rounded-2xl bg-white border border-[#dbeafe] animate-pulse" />
                ))}
              </div>
            ) : colleges.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#dbeafe] p-12 text-center shadow-sm">
                <p className="text-lg font-semibold text-[#0f172a]">No matching colleges found</p>
                <p className="text-[13.5px] text-[#475569] mt-1">
                  Try clearing a district or locality filter, or search by State name.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {colleges.map((col, idx) => (
                  <article
                    key={`${col.aishe_code || 'aishe'}-${col.district || 'd'}-${idx}`}
                    className="rounded-2xl bg-white border border-[#dbeafe] hover:border-[#2563eb] shadow-sm hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#eff6ff] border border-[#bfdbfe] text-[#1d4ed8]">
                          {col.aishe_code || 'AISHE'}
                        </span>
                        <span className={`font-mono text-[10.5px] font-semibold px-2.5 py-0.5 rounded-md ${
                          col.localityTier === 'Metro Hub'
                            ? 'bg-[#1e3a8a] text-white'
                            : 'bg-[#f1f5f9] text-[#334155] border border-[#cbd5e1]'
                        }`}>
                          {col.localityTier}
                        </span>
                      </div>

                      <h2 className="font-jakarta text-[16px] font-bold text-[#0f172a] leading-snug">
                        {col.name}
                      </h2>
                      <p className="text-[13px] text-[#475569] mt-1">
                        {col.district ? `${col.district}, ` : ''}{col.state} · {col.kindLabel}
                      </p>

                      {col.curated && (
                        <div className="mt-3.5 rounded-xl bg-[#f8fafc] border border-[#bfdbfe] p-3 space-y-1.5 text-[12.5px]">
                          <div className="flex items-center justify-between text-[#2563eb] font-mono text-[11px] font-bold uppercase tracking-wider">
                            <span>Skope Deep Profile</span>
                            {col.curated.tier && <span>{col.curated.tier}</span>}
                          </div>
                          {col.curated.fees && (
                            <p className="text-[#334155] m-0">
                              <strong className="text-[#0f172a]">Fees:</strong> {col.curated.fees}
                            </p>
                          )}
                          {col.curated.avgPackage && (
                            <p className="text-[#334155] m-0">
                              <strong className="text-[#0f172a]">Placements:</strong> {col.curated.avgPackage}
                            </p>
                          )}
                          {col.curated.redditVerdict && (
                            <p className="text-[#475569] m-0 line-clamp-2">
                              <strong className="text-[#1d4ed8]">Student Reality:</strong> {col.curated.redditVerdict}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openPublicReviews(col)}
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12.5px] font-semibold transition-colors shadow-sm"
                    >
                      Inspect Public Reviews (Reddit / Shiksha / NIRF)
                    </button>
                  </article>
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#cbd5e1] text-[13px] font-semibold text-[#0f172a] hover:border-[#2563eb] disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-mono text-[12.5px] text-[#334155]">
                  Page {page} of {totalPages.toLocaleString('en-IN')}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#cbd5e1] text-[13px] font-semibold text-[#0f172a] hover:border-[#2563eb] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            {/* Courses Catalog Tab */}
            <section className="mb-6 rounded-2xl bg-white border border-[#dbeafe] shadow-sm p-4 sm:p-5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-7">
                  <label htmlFor="course-search" className="sr-only">Search courses or entrance exams</label>
                  <input
                    id="course-search"
                    type="text"
                    value={courseQ}
                    onChange={(e) => setCourseQ(e.target.value)}
                    placeholder="Search degrees (e.g. VLSI, Bioinformatics, IPM, UCEED, Forensic, Robotics)..."
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-[#0f172a] placeholder:text-[#64748b] text-[13.5px] outline-none focus:border-[#2563eb]"
                  />
                </div>
                <div className="md:col-span-5">
                  <label htmlFor="course-stream" className="sr-only">Filter by academic discipline</label>
                  <select
                    id="course-stream"
                    value={streamFilter}
                    onChange={(e) => setStreamFilter(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-[#0f172a] text-[13.5px] outline-none focus:border-[#2563eb]"
                  >
                    <option value="all">All Academic Streams &amp; Disciplines</option>
                    {meta.streams.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {loadingCourses ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-44 rounded-2xl bg-white border border-[#dbeafe] animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {courses.map((course) => (
                  <article
                    key={course.id}
                    className="rounded-2xl bg-white border border-[#dbeafe] hover:border-[#2563eb] shadow-sm p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#eff6ff] border border-[#bfdbfe] text-[#1d4ed8]">
                        {course.stream}
                      </span>
                      <span className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#f1f5f9] text-[#334155] border border-[#cbd5e1]">
                        {course.duration} · {course.category}
                      </span>
                    </div>

                    <h2 className="font-jakarta text-[17px] font-bold text-[#0f172a] leading-snug">
                      {course.name}
                    </h2>

                    <div className="text-[13px] text-[#334155] space-y-1.5">
                      <p className="m-0">
                        <strong className="text-[#0f172a]">Eligibility:</strong> {course.eligibility}
                      </p>
                      <p className="m-0">
                        <strong className="text-[#0f172a]">Key Exams:</strong> {(course.exams || []).join(', ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(course.outcomes || []).map((out) => (
                        <span
                          key={out}
                          className="text-[11.5px] font-medium px-2.5 py-1 rounded-lg bg-[#eff6ff] border border-[#dbeafe] text-[#1e3a8a]"
                        >
                          {out}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Public Reviews Synthesis Modal — Crisp Blue & White */}
      {reviewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Public reviews for ${reviewTarget.name}`}
          className="fixed inset-0 z-[100] bg-[#0f172a]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReviewTarget(null)}
        >
          <div
            className="w-full max-w-xl rounded-3xl bg-white text-[#0f172a] border border-[#bfdbfe] shadow-2xl p-6 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#e2e8f0] pb-3">
              <div>
                <div className="font-mono text-[11px] font-bold text-[#2563eb] uppercase tracking-wider">
                  {reviewTarget.aishe_code} · Public Reputation Check
                </div>
                <h3 className="font-jakarta text-lg font-bold text-[#0f172a] mt-0.5">
                  {reviewTarget.name}
                </h3>
                <p className="text-[12.5px] text-[#475569]">
                  {reviewTarget.district}, {reviewTarget.state}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                aria-label="Close review modal"
                className="w-9 h-9 rounded-full bg-[#f1f5f9] text-[#0f172a] hover:bg-[#dbeafe] border-none text-base font-bold"
              >
                ✕
              </button>
            </div>

            {reviewLoading ? (
              <div className="py-10 text-center space-y-2">
                <div className="w-8 h-8 border-2 border-[#dbeafe] border-t-[#2563eb] rounded-full animate-spin mx-auto" />
                <p className="text-[13px] text-[#475569]">
                  Checking Reddit, Shiksha, Collegedunia &amp; official records...
                </p>
              </div>
            ) : (
              <div className="text-[14px] text-[#1e293b] leading-relaxed">
                {renderFormattedText(reviewText, { light: true })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
