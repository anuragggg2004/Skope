// =============================================
// SKOPE — AI-Powered Career Discovery Platform
// Backend Server (Google Gemini API — FREE)
// =============================================
//
// DEVELOPMENT:
//   Terminal 1: npm run dev       (React on port 5173)
//   Terminal 2: node server.js    (Express on port 3000)
//   Vite proxies /api/* to localhost:3000
//
// PRODUCTION:
//   npm run build
//   node server.js
//   Express serves /dist folder
//
// ENVIRONMENT SETUP:
//   Create .env file with:
//   GEMINI_API_KEY=your_gemini_api_key_here
//   PORT=3000
//
// Get free API key at: https://aistudio.google.com/apikey
// =============================================

import './server/env.js'
import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import Report from './models/Report.js'
import Admin from './models/Admin.js'
import AuditLog from './models/AuditLog.js'
import Feedback from './models/Feedback.js'
import SystemSettings from './models/SystemSettings.js'
import College from './models/College.js'
import User from './models/User.js'
import PasswordResetToken from './models/PasswordResetToken.js'
import fs from 'fs'
import crypto from 'crypto'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import mongoSanitize from 'express-mongo-sanitize'
import compression from 'compression'
import { z } from 'zod'
import {
  authenticateUser,
  signUserToken,
  USER_COOKIE_NAME,
  getUserCookieOptions
} from './server/jwtAuth.js'
import {
  authenticateAdmin,
  requireRole,
  signAdminToken,
  logAudit,
  ADMIN_COOKIE_NAME,
  getAdminCookieOptions,
  getAdminSecret
} from './server/adminAuth.js'
import { sendPasswordResetEmail } from './server/emailService.js'


// =============================================
// LOCAL RAG KNOWLEDGE BASE INITIALIZATION
// =============================================
const kbPath = path.join(process.cwd(), 'data', 'knowledge_base.json')
let knowledgeBase = null
try {
  if (fs.existsSync(kbPath)) {
    knowledgeBase = JSON.parse(fs.readFileSync(kbPath, 'utf8'))
    console.log(`[RAG] Loaded knowledge base successfully. (${knowledgeBase.colleges?.length || 0} colleges, ${knowledgeBase.exams?.length || 0} exams)`)
  } else {
    console.warn(`[RAG] Knowledge base file not found at: ${kbPath}`)
  }
} catch (err) {
  console.error('[RAG] Error loading knowledge base:', err.message)
}

// =============================================
// NATIONAL AISHE DIRECTORY (70,865 INSTITUTIONS) & INDIA COURSE CATALOG
// =============================================
const METRO_DISTRICTS = new Set([
  'delhi', 'new delhi', 'central', 'east', 'north', 'north east', 'north west', 'shahdara', 'south', 'south east', 'south west', 'west',
  'mumbai', 'mumbai suburban', 'thane', 'pune', 'bengaluru urban', 'bangalore urban', 'chennai', 'hyderabad', 'rangareddy', 'medchal malkajgiri',
  'kolkata', 'ahmedabad', 'chandigarh', 'jaipur', 'lucknow', 'gurugram', 'faridabad', 'gautam buddha nagar', 'ghaziabad', 'ernakulam', 'kochi', 'indore', 'nagpur', 'surat', 'vadodara'
])

function normalizeDirText(val = '') {
  return String(val).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
}

function classifyAisheKind(code = '') {
  if (code.startsWith('U-')) return { kind: 'U', kindLabel: 'University / INI' }
  if (code.startsWith('S-')) return { kind: 'S', kindLabel: 'Standalone Institute' }
  return { kind: 'C', kindLabel: 'College / Affiliated Institute' }
}

const curatedByNormName = new Map()
if (Array.isArray(knowledgeBase?.colleges)) {
  for (const col of knowledgeBase.colleges) {
    const cleanName = normalizeDirText((col.name || '').replace(/\([^)]*\)/g, ''))
    if (cleanName) curatedByNormName.set(cleanName, col)
  }
}

const aishePath = path.join(process.cwd(), 'node_modules', 'aishe-institutions-list', 'data', 'institutions.json')
let aisheInstitutions = []
let aisheStates = []
const aisheDistrictsByState = {}
const aisheByState = new Map()
const directoryQueryCache = new Map()
const DIR_CACHE_MAX = 120
const DIR_CACHE_TTL_MS = 5 * 60 * 1000

try {
  if (fs.existsSync(aishePath)) {
    const rawAishe = JSON.parse(fs.readFileSync(aishePath, 'utf8'))
    const stateSet = new Set()
    const districtMap = new Map()

    aisheInstitutions = rawAishe.map((inst) => {
      const name = String(inst.name || '').trim()
      const state = String(inst.state || '').trim()
      const district = String(inst.district || '').trim()
      const aishe_code = String(inst.aishe_code || '').trim()
      const _lcName = normalizeDirText(name)
      const _lcState = normalizeDirText(state)
      const _lcDistrict = normalizeDirText(district)
      const _lcCode = aishe_code.toLowerCase()
      const { kind, kindLabel } = classifyAisheKind(aishe_code)
      const localityTier = METRO_DISTRICTS.has(_lcDistrict) ? 'Metro Hub' : 'District / Regional & Rural'

      if (state) {
        stateSet.add(state)
        if (!districtMap.has(state)) districtMap.set(state, new Set())
        if (district) districtMap.get(state).add(district)
      }

      // Attach curated record when names overlap closely
      const curated = curatedByNormName.get(_lcName) || null

      return {
        aishe_code,
        name,
        state,
        district,
        kind,
        kindLabel,
        localityTier,
        curated,
        _lcName,
        _lcState,
        _lcDistrict,
        _lcCode
      }
    })

    aisheStates = [...stateSet].sort((a, b) => a.localeCompare(b))
    for (const [st, dSet] of districtMap.entries()) {
      aisheDistrictsByState[st] = [...dSet].sort((a, b) => a.localeCompare(b))
    }
    for (const inst of aisheInstitutions) {
      if (!inst.state) continue
      if (!aisheByState.has(inst.state)) aisheByState.set(inst.state, [])
      aisheByState.get(inst.state).push(inst)
    }
    console.log(`[RAG] Indexed ${aisheInstitutions.length} AISHE institutions across ${aisheStates.length} States/UTs.`)
  }
} catch (err) {
  console.error('[RAG] Error loading AISHE institutions:', err.message)
}

const coursesCatalogPath = path.join(process.cwd(), 'data', 'indian_courses_catalog.json')
let indianCoursesCatalog = []
try {
  if (fs.existsSync(coursesCatalogPath)) {
    const parsedCourses = JSON.parse(fs.readFileSync(coursesCatalogPath, 'utf8'))
    indianCoursesCatalog = Array.isArray(parsedCourses.courses) ? parsedCourses.courses : []
    console.log(`[RAG] Indexed ${indianCoursesCatalog.length} Indian UG/integrated course pathways.`)
  }
} catch (err) {
  console.error('[RAG] Error loading Indian courses catalog:', err.message)
}

// RAG Retrieval Helper
const GENERIC_ACRONYMS = new Set(['iit', 'nit', 'iiit', 'iim', 'ihm', 'aiims', 'iiser', 'nlu', 'du'])
const STOP_WORDS = new Set(['about', 'after', 'best', 'branch', 'branches', 'campus', 'college', 'colleges', 'compare', 'course', 'courses', 'cutoff', 'cutoffs', 'district', 'exam', 'exams', 'fees', 'from', 'good', 'hostel', 'how', 'india', 'indian', 'info', 'institute', 'near', 'package', 'placements', 'ranking', 'reddit', 'review', 'reviews', 'rural', 'should', 'state', 'tell', 'what', 'which', 'with', 'worth', 'your'])

function matchesKeyword(query, rawMessage, kw) {
  if (!kw || kw.length < 2) return false
  const normalized = kw.trim().toLowerCase()
  if (normalized.length <= 4) {
    return new RegExp(`\\b${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(rawMessage)
  }
  return query.includes(normalized)
}

function searchAisheDirectory(query, limit = 5) {
  if (!aisheInstitutions.length || !query) return []
  const norm = normalizeDirText(query)
  const rawTokens = norm.split(' ').filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
  if (rawTokens.length === 0) return []

  // Direct AISHE code lookup (e.g. C-6547, U-0100)
  const codeMatch = query.match(/\b([CUS]-\d{3,6})\b/i)
  if (codeMatch) {
    const targetCode = codeMatch[1].toLowerCase()
    const exact = aisheInstitutions.filter((inst) => inst._lcCode === targetCode)
    if (exact.length > 0) return exact.slice(0, limit)
  }

  const scored = []
  for (const inst of aisheInstitutions) {
    let score = 0
    for (const token of rawTokens) {
      if (inst._lcName.includes(token)) score += 3
      else if (inst._lcDistrict.includes(token)) score += 2
      else if (inst._lcState.includes(token)) score += 1
    }
    const minScore = rawTokens.length === 1 ? 3 : rawTokens.length >= 2 ? 5 : 3
    if (score >= minScore) {
      scored.push({ inst, score })
    }
  }

  scored.sort((a, b) => b.score - a.score || (b.inst.curated ? 1 : 0) - (a.inst.curated ? 1 : 0))
  return scored.slice(0, limit).map((item) => item.inst)
}

function retrieveRAGContext(userMessage) {
  if (!userMessage) return ''

  const query = userMessage.toLowerCase()
  const matchedColleges = []
  const matchedExams = []
  const matchedCourses = []

  // 1. Search curated colleges (fees, placements, admissions, Reddit verdicts)
  if (Array.isArray(knowledgeBase?.colleges)) {
    for (const col of knowledgeBase.colleges) {
      const hasKeywordMatch =
        Array.isArray(col.keywords) &&
        col.keywords.some(kw => matchesKeyword(query, userMessage, kw))
      const colName = (col.name || '').toLowerCase()
      const baseName = colName
        .replace(/\s*\([^)]*\)/g, '')
        .replace(/\s*,\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      const colIdText = (col.id || '').replace(/_/g, ' ').toLowerCase()
      const acronymMatch = colName.match(/\(([^)]{2,12})\)/)
      const acronym = acronymMatch ? acronymMatch[1].trim() : ''

      const matched =
        hasKeywordMatch ||
        (colName.length >= 4 && query.includes(colName)) ||
        (baseName.length >= 5 && query.includes(baseName)) ||
        (colIdText.length >= 4 && query.includes(colIdText)) ||
        (acronym.length >= 3 && !GENERIC_ACRONYMS.has(acronym) && new RegExp(`\\b${acronym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(userMessage))

      if (matched) {
        matchedColleges.push(col)
        if (matchedColleges.length >= 5) break
      }
    }
  }

  // 2. Search national AISHE registry (state/district/rural & city institutions)
  const aisheMatches = searchAisheDirectory(userMessage, 5)

  // 3. Search entrance exams
  if (Array.isArray(knowledgeBase?.exams)) {
    for (const exam of knowledgeBase.exams) {
      const hasKeywordMatch =
        Array.isArray(exam.keywords) &&
        exam.keywords.some(kw => kw && kw.length >= 2 && query.includes(kw.toLowerCase()))
      const examName = (exam.name || '').toLowerCase()
      if (hasKeywordMatch || (examName.length >= 3 && query.includes(examName))) {
        matchedExams.push(exam)
        if (matchedExams.length >= 5) break
      }
    }
  }

  // 4. Search comprehensive Indian post-12 course catalog
  for (const course of indianCoursesCatalog) {
    const kws = Array.isArray(course.keywords) ? course.keywords : []
    const hit =
      kws.some((kw) => matchesKeyword(query, userMessage, kw)) ||
      query.includes((course.name || '').toLowerCase()) ||
      (Array.isArray(course.abbreviations) && course.abbreviations.some((a) => matchesKeyword(query, userMessage, a)))
    if (hit) {
      matchedCourses.push(course)
      if (matchedCourses.length >= 4) break
    }
  }

  if (matchedColleges.length === 0 && aisheMatches.length === 0 && matchedExams.length === 0 && matchedCourses.length === 0) {
    return ''
  }

  let context = '\n\n[VERIFIED LOCAL RAG CONTEXT - INJECTED TRUTHS]\n'
  context += 'Use the following verified institutional and course records. Do not contradict them or fabricate unavailable stats:\n'

  if (matchedColleges.length > 0) {
    context += '\nColleges Reference Data:\n'
    matchedColleges.forEach(col => {
      const fees = col.financials?.approx_annual_fee || col.fees || 'Not listed'
      const placements =
        col.placements?.avg_package ||
        (typeof col.placements === 'string' ? col.placements : 'Not listed')
      const admission =
        col.admission?.process ||
        (Array.isArray(col.admission?.exams) ? col.admission.exams.join(', ') : null) ||
        (typeof col.admission === 'string' ? col.admission : 'Not listed')
      const verdict = col.vibe_and_culture?.reddit_verdict || col.reddit_verdict || 'Not listed'
      const caution = col.placements?.reality_check || col.caution || 'Not listed'

      context += `- **${col.name}**:\n`
      context += `  * Fees: ${fees}\n`
      context += `  * Placements: ${placements}\n`
      context += `  * Admission Pathway: ${admission}\n`
      context += `  * Student Reddit Verdict: ${verdict}\n`
      context += `  * Caution: ${caution}\n`
    })
  }

  if (aisheMatches.length > 0) {
    context += '\nAISHE All-India Registered Institutions Matches (City/District/Rural Registry):\n'
    aisheMatches.forEach((inst) => {
      context += `- **${inst.name}** [${inst.aishe_code}] (${inst.kindLabel} · ${inst.district}, ${inst.state} · ${inst.localityTier})\n`
    })
  }

  if (matchedCourses.length > 0) {
    context += '\nIndian Post-12 Courses Catalog Matches:\n'
    matchedCourses.forEach((c) => {
      context += `- **${c.name}** (${c.duration} · ${c.category} · Stream: ${c.stream})\n`
      context += `  * Eligibility: ${c.eligibility} | Exams: ${c.exams.join(', ')}\n`
      context += `  * Outcomes: ${c.outcomes.join(', ')}\n`
    })
  }

  if (matchedExams.length > 0) {
    context += '\nEntrance Exams Reference Data:\n'
    matchedExams.forEach(exam => {
      context += `- **${exam.name}**:\n`
      context += `  * Eligibility: ${exam.eligibility}\n`
      context += `  * Format & Structure: ${exam.structure}\n`
      context += `  * Difficulty/Acceptance Rates: ${exam.difficulty}\n`
      context += `  * Accepting Colleges: ${exam.colleges_accepting}\n`
    })
  }

  return context
}

// Connect to MongoDB Atlas (if URI is provided)
const MONGODB_URI = process.env.MONGODB_URI
if (MONGODB_URI && !MONGODB_URI.includes('<password>')) {
  mongoose.connect(MONGODB_URI, { family: 4 })
    .then(async () => {
      console.log('Connected to MongoDB Atlas successfully.')
      await seedAdminData()
    })
    .catch((err) => console.error('MongoDB Atlas connection error:', err))
} else {
  console.log('MongoDB connection skipped: MONGODB_URI is not set or still has <password> placeholder.')
}

// =============================================
// STARTUP SEEDING — Admin, Settings, Colleges
// =============================================
async function seedAdminData() {
  try {
    // Seed founder admin account if none exists (requires explicit env var — no weak fallback)
    const adminCount = await Admin.countDocuments()
    if (adminCount === 0) {
      const adminPassword = process.env.INITIAL_ADMIN_PASSWORD
      if (!adminPassword) {
        console.error('[Seed] Skipping founder admin creation: INITIAL_ADMIN_PASSWORD env var is not set.')
      } else {
        await Admin.create({
          email: process.env.INITIAL_ADMIN_EMAIL || 'atiwary253@gmail.com',
          password: adminPassword,
          role: 'founder',
          displayName: 'Anurag Tiwary'
        })
        console.log('[Seed] Founder admin account created.')
      }
    }

    // Seed global system settings singleton
    const settingsCount = await SystemSettings.countDocuments()
    if (settingsCount === 0) {
      await SystemSettings.create({ key: 'global' })
      console.log('[Seed] Default system settings created.')
    }

    // Seed colleges from RAG knowledge base
    const collegeCount = await College.countDocuments()
    if (collegeCount === 0 && knowledgeBase?.colleges?.length) {
      const docs = knowledgeBase.colleges.map(c => ({
        name: c.name || 'Unknown',
        state: c.location?.region || c.state || '',
        city: (typeof c.location === 'string' ? c.location : c.location?.city) || c.city || '',
        type: c.type || 'Other',
        status: (c.is_hidden_gem || c.tier === 'hidden-gem') ? 'hidden_gem' : 'verified',
        importedFromRAG: true
      }))
      await College.insertMany(docs, { ordered: false }).catch(() => {})
      console.log(`[Seed] Seeded ${docs.length} colleges from knowledge base.`)
    }
  } catch (err) {
    console.error('[Seed] Error during startup seeding:', err.message)
  }
}

const app = express()

// Trust reverse proxy (needed for express-rate-limit on Render/proxies)
app.set('trust proxy', 1)

// 1. Enable secure HTTP headers with tightened Helmet CSP
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://api.fontshare.com"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'", "https://generativelanguage.googleapis.com", "https://openrouter.ai", "ws:", "wss:"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://api.fontshare.com", "https://cdn.fontshare.com"],
      frameSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: false,
}))

// 2. Enable response compression (gzip) & cookie parsing
app.use(compression())
app.use(cookieParser())

// 2b. Structured request logger + X-Request-Id + rolling p95 latency tracker
const latencySamples = []
const MAX_LATENCY_SAMPLES = 500
function computeP95(samples) {
  if (!samples.length) return 0
  const sorted = [...samples].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))
  return Math.round(sorted[idx])
}

app.use((req, res, next) => {
  const reqId = req.headers['x-request-id'] || crypto.randomUUID()
  res.setHeader('X-Request-Id', reqId)
  req.requestId = reqId
  const startedAt = Date.now()
  res.on('finish', () => {
    const durationMs = Date.now() - startedAt
    if (req.path.startsWith('/api/')) {
      latencySamples.push(durationMs)
      if (latencySamples.length > MAX_LATENCY_SAMPLES) latencySamples.shift()
      if (process.env.NODE_ENV !== 'test') {
        console.log(JSON.stringify({
          level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
          requestId: reqId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs
        }))
      }
    }
  })
  next()
})

// 3. Prevent NoSQL query injection attacks
app.use(mongoSanitize())

// 4. Hardened explicit CORS allowlist (no wildcard *.onrender.com / *.ngrok-free.dev)
const extraAllowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://anuraggg.tech',
  'https://www.anuraggg.tech',
  ...(process.env.APP_URL ? [process.env.APP_URL.replace(/\/$/, '')] : []),
  ...extraAllowedOrigins
]

function isOriginAllowed(origin) {
  if (!origin) return true
  try {
    const normalized = origin.replace(/\/$/, '')
    if (allowedOrigins.includes(normalized)) return true
    const url = new URL(origin)
    if (process.env.NODE_ENV !== 'production' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')) {
      return true
    }
    return false
  } catch {
    return false
  }
}

app.use(cors({
  origin: function (origin, callback) {
    if (isOriginAllowed(origin)) return callback(null, true)
    return callback(new Error('CORS policy does not allow access from this origin'), false)
  },
  credentials: true
}))

// 4b. Lightweight CSRF origin guard for state-changing API requests using cookies
app.use('/api/', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const hasCookieAuth = Boolean(req.cookies?.[USER_COOKIE_NAME] || req.cookies?.[ADMIN_COOKIE_NAME])
  const hasBearerAuth = Boolean(req.headers.authorization?.startsWith('Bearer '))
  if (hasCookieAuth && !hasBearerAuth) {
    const origin = req.headers.origin
    if (origin && !isOriginAllowed(origin)) {
      return res.status(403).json({ error: 'CSRF check failed: disallowed origin.' })
    }
  }
  next()
})

// 5. Parse request payloads with size limits (512kb supports full 15-college PathReports)
app.use(express.json({ limit: '512kb' }))

// 5b. Cached runtime SystemSettings enforcement
const DEFAULT_RUNTIME_SETTINGS = {
  panicMode: false,
  ragSearchEnabled: true,
  pdfDownloadEnabled: true,
  collegeRecommendationsEnabled: true,
  aiConversationEnabled: true,
  userSignupsEnabled: true,
  maxConversationExchanges: 20
}
let settingsCache = { data: null, fetchedAt: 0 }

async function getRuntimeSettings() {
  if (mongoose.connection.readyState !== 1) {
    return DEFAULT_RUNTIME_SETTINGS
  }
  const now = Date.now()
  if (settingsCache.data && now - settingsCache.fetchedAt < 30000) {
    return settingsCache.data
  }
  try {
    const doc = await SystemSettings.findOne({ key: 'global' }).lean()
    const resolved = doc ? { ...DEFAULT_RUNTIME_SETTINGS, ...doc } : DEFAULT_RUNTIME_SETTINGS
    settingsCache = { data: resolved, fetchedAt: now }
    return resolved
  } catch {
    return DEFAULT_RUNTIME_SETTINGS
  }
}

async function requireNotPanicMode(req, res, next) {
  const settings = await getRuntimeSettings()
  if (settings.panicMode) {
    return res.status(503).json({ error: 'Platform is currently in maintenance mode. Please try again shortly.' })
  }
  req.runtimeSettings = settings
  next()
}

async function requireAiAvailable(req, res, next) {
  const settings = req.runtimeSettings || await getRuntimeSettings()
  if (settings.panicMode) {
    return res.status(503).json({ error: 'Platform is currently in maintenance mode. Please try again shortly.' })
  }
  if (settings.aiConversationEnabled === false) {
    return res.status(503).json({ error: 'AI counselling is temporarily paused.' })
  }
  req.runtimeSettings = settings
  next()
}

// 6. Rate Limiting Setup (Standard & AI-specific)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again later.' }
})
app.use('/api/', globalLimiter)

const aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI request limit exceeded. Please wait a few minutes before trying again.' }
})
app.use('/api/generate-report', aiLimiter)
app.use('/api/what-if', aiLimiter)
app.use('/api/upgrade-report', aiLimiter)
app.use('/api/chat', aiLimiter)
app.use('/api/next-question', aiLimiter)

// Robust JSON parser with regex recovery for AI outputs
function parseAIResponseJSON(text) {
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  try {
    return JSON.parse(cleaned)
  } catch (err) {
    console.warn('[AI] JSON.parse failed on direct text. Attempting regex extraction...')
    const match = cleaned.match(/\{[\s\S]*\}/)
    if (match) {
      try {
        return JSON.parse(match[0])
      } catch (subErr) {
        console.error('[AI] Regex JSON extraction failed:', subErr.message)
      }
    }
    throw new Error('Failed to parse AI response as JSON: ' + err.message)
  }
}

// Zod request payload schemas
const AdaptiveQuestionsSchema = z.object({
  answers: z.object({
    q1: z.string().min(1, 'q1 answer is required'),
    q2: z.string().min(1, 'q2 answer is required'),
    q3: z.string().min(1, 'q3 answer is required')
  })
})

const NextQuestionSchema = z.object({
  answers: z.object({
    q1: z.string().min(1),
    q2: z.string().optional(),
    q3: z.string().optional(),
    q4: z.string().optional(),
    q5: z.string().optional()
  }).passthrough(),
  chatHistory: z.array(
    z.object({
      role: z.enum(['user', 'assistant', 'model']),
      content: z.string().min(1)
    })
  ).optional()
})

const GenerateReportSchema = z.object({
  phase1: z.object({
    q1: z.string().min(1),
    q2: z.string().min(1),
    q3: z.string().min(1),
    q4: z.string().optional(),
    q5: z.string().optional()
  }).passthrough(),
  phase2: z.record(z.string()).optional(),
  chatHistory: z.array(
    z.object({
      role: z.enum(['user', 'assistant', 'model']),
      content: z.string().min(1)
    })
  ).optional(),
  preferences: z.object({
    budget: z.string().min(1),
    cities: z.array(z.string()),
    ai_relevance: z.string().min(1),
    additional_note: z.string().optional()
  }).optional(),
  brutally_honest: z.boolean().optional()
})

const ChatSchema = z.object({
  message: z.string().min(1),
  pathreport: z.record(z.any()),
  history: z.array(
    z.object({
      role: z.enum(['user', 'assistant', 'model']),
      content: z.string().min(1)
    })
  ).optional()
})

const WhatIfSchema = z.object({
  scenario: z.string().min(1),
  pathreport: z.record(z.any())
})

const UpgradeReportSchema = z.object({
  pathreport: z.record(z.any())
})

const SaveReportSchema = z.object({
  userId: z.string().min(1),
  email: z.string().email(),
  reportData: z.record(z.any())
})

const PORT = process.env.PORT || 3000
const GEMINI_API_KEY = process.env.GEMINI_API_KEY
const MODELS = ['gemini-3-flash-preview', 'gemini-flash-lite-latest', 'gemini-flash-latest', 'gemma-4-31b-it', 'gemma-4-26b-a4b-it', 'gemini-2.5-flash']

// Helper: fetch with AbortController timeout + retry on 429/503
async function fetchWithRetry(url, options, retries = 2, timeoutMs = 35000) {
  for (let i = 0; i < retries; i++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    let response
    try {
      response = await fetch(url, { ...options, signal: controller.signal })
    } finally {
      clearTimeout(timer)
    }
    if ((response.status === 429 || response.status === 503) && i < retries - 1) {
      // Fail fast for user experience: max 5 seconds wait
      let waitMs = 2000 
      try {
        const errBody = await response.clone().json()
        const retryDetail = errBody?.error?.details?.find(d => d['@type']?.includes('RetryInfo'))
        if (retryDetail?.retryDelay) {
          const parsed = parseInt(retryDetail.retryDelay)
          if (parsed > 0) waitMs = (parsed + 1) * 1000
        }
      } catch {}
      
      // If delay is too long, skip retry and throw to trigger OpenRouter fallback immediately
      if (waitMs > 5000) {
        console.log(`Rate limit delay is too long (${waitMs}ms), failing fast to trigger fallback...`)
        return response
      }

      console.log(`Rate limited, retrying in ${Math.round(waitMs / 1000)}s (attempt ${i + 2}/${retries})...`)
      await new Promise(r => setTimeout(r, waitMs))
      continue
    }
    return response
  }
}

// Centralized runner that tries models in order if rate limited, quota over, or token limit exceeded
async function callAIBase(payload) {
  let lastError = null
  if (!isCircuitOpen('gemini')) {
    for (const model of MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
    console.log(`[AI] Attempting generation with model: ${model}`)
    try {
      const headers = { 'Content-Type': 'application/json' }
      if (GEMINI_API_KEY) {
        headers['x-goog-api-key'] = GEMINI_API_KEY
      }
      // Gemma models do not support tools, responseMimeType, or system_instruction in v1beta
      let modelPayload = payload
      if (model.startsWith('gemma-')) {
        const sysText = payload.system_instruction?.parts?.[0]?.text || ''
        const clonedContents = (payload.contents || []).map((c, idx) =>
          idx === 0 && sysText
            ? { role: c.role, parts: [{ text: `${sysText}\n\n${c.parts?.[0]?.text || ''}` }] }
            : c
        )
        const { responseMimeType, ...restGenConfig } = payload.generationConfig || {}
        modelPayload = { contents: clonedContents, generationConfig: restGenConfig }
      }
      const response = await fetchWithRetry(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(modelPayload)
      })

      if (!response.ok) {
        const errText = await response.text()
        console.error(`[AI] Model ${model} returned error status ${response.status}:`, errText)
        lastError = new Error(`Model ${model} returned ${response.status}: ${errText}`)
        continue // Try next model
      }

      const responseBody = await response.json()
      if (!responseBody.candidates || responseBody.candidates.length === 0) {
        console.error(`[AI] Model ${model} returned no candidates:`, JSON.stringify(responseBody))
        lastError = new Error(`Model ${model} returned no candidates`)
        continue // Try next model
      }

      const parts = responseBody.candidates[0].content?.parts || []
      const nonThoughtParts = parts.filter((p) => !p.thought && typeof p.text === 'string' && p.text.trim())
      let text = (nonThoughtParts.length > 0 ? nonThoughtParts : parts)
        .map((p) => (typeof p.text === 'string' ? p.text : ''))
        .join('\n')
        .trim()

      // Guardrail: strip leaked inline draft/reasoning preambles if emitted by Gemma models
      const finalMarkerMatch = text.match(/(?:^|\n)\s*\*{0,2}(?:Final\s+Final\s+Version|Final\s+Polish|Final\s+Version|Final\s+Response|Final\s+Answer)\*{0,2}\s*:\s*([\s\S]+)$/i)
      if (finalMarkerMatch && finalMarkerMatch[1]?.trim() && !text.trim().startsWith('{')) {
        text = finalMarkerMatch[1].trim()
      }

      if (!text) {
        console.error(`[AI] Model ${model} returned empty text:`, JSON.stringify(responseBody))
        lastError = new Error(`Model ${model} returned empty text`)
        continue // Try next model
      }

      console.log(`[AI] Successful response from model: ${model}`)
      resetCircuit('gemini')
      return text
    } catch (err) {
      console.error(`[AI] Fetch / network error on model ${model}:`, err.message)
      lastError = err
      // Try next model
    }
    }
    if (lastError) recordCircuitFailure('gemini')
  }

  // OpenRouter Fallback Integration
  const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
  if (OPENROUTER_API_KEY && !isCircuitOpen('openrouter')) {
    console.log(`[AI] All Gemini models failed or rate-limited. Activating OpenRouter fallback...`)
    try {
      // 1. Extract system instruction and messages from Gemini payload
      const systemPrompt = payload.system_instruction?.parts?.[0]?.text || ""
      const messages = []
      
      if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt })
      }
      
      // Parse contents from Gemini schema to OpenAI schema
      if (Array.isArray(payload.contents)) {
        payload.contents.forEach(content => {
          const role = content.role === 'model' ? 'assistant' : 'user'
          const text = content.parts?.[0]?.text || ""
          messages.push({ role, content: text })
        })
      }
      
      // 2. Build OpenRouter request payload with fallbacks
      const openRouterModels = [
        'meta-llama/llama-3.3-70b-instruct',
        'google/gemini-2.5-flash',
        'deepseek/deepseek-chat',
        'meta-llama/llama-3.3-70b-instruct:free'
      ]

      let openRouterError = null
      for (const openRouterModel of openRouterModels) {
        console.log(`[AI] Querying OpenRouter model: ${openRouterModel}`)
        try {
          const openRouterPayload = {
            model: openRouterModel,
            messages: messages,
            temperature: payload.generationConfig?.temperature || 0.7
          }
          
          if (payload.generationConfig?.responseMimeType === 'application/json') {
            openRouterPayload.response_format = { type: 'json_object' }
          }
          
          const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
              'HTTP-Referer': 'https://anuraggg.tech',
              'X-Title': 'Skope Platform'
            },
            body: JSON.stringify(openRouterPayload)
          })

          if (!response.ok) {
            const errText = await response.text()
            console.error(`[AI] OpenRouter model ${openRouterModel} returned error status ${response.status}:`, errText)
            openRouterError = new Error(`OpenRouter returned status ${response.status}: ${errText}`)
            continue
          }

          const responseBody = await response.json()
          const text = responseBody.choices?.[0]?.message?.content
          if (!text) {
            console.error(`[AI] OpenRouter model ${openRouterModel} returned empty text`)
            openRouterError = new Error(`Empty message returned from OpenRouter model ${openRouterModel}`)
            continue
          }

          console.log(`[AI] Successful response from OpenRouter (${openRouterModel})`)
          return text
        } catch (err) {
          console.error(`[AI] OpenRouter error for model ${openRouterModel}:`, err.message)
          openRouterError = err
        }
      }
      throw openRouterError || new Error("All OpenRouter models failed.")
    } catch (openRouterErr) {
      console.error(`[AI] OpenRouter fallback failed:`, openRouterErr.message)
      lastError = new Error(`Both Gemini and OpenRouter failed. Last OpenRouter error: ${openRouterErr.message}`)
    }
  }

  throw lastError || new Error("All available AI models (Gemini + OpenRouter) failed.")
}

// Reusable Gemini helper (single turn)
async function callAI(systemPrompt, userPrompt, useSearch = false) {
  const payload = {
    system_instruction: {
      parts: [{ text: systemPrompt }]
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }]
      }
    ],
    generationConfig: {
      temperature: 0.65,
      maxOutputTokens: 24576
    }
  }

  if (useSearch) {
    payload.tools = [{ googleSearch: {} }]
  } else {
    payload.generationConfig.responseMimeType = 'application/json'
  }

  return await callAIBase(payload)
}

// Reusable Gemini helper (single turn, plain text response)
async function callAIText(systemPrompt, userPrompt) {
  const payload = {
    system_instruction: {
      parts: [{ text: systemPrompt }]
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }]
      }
    ],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 4096
    }
  }
  return await callAIBase(payload)
}

// Reusable Gemini helper for multi-turn chat
async function callAIChat(systemPrompt, messages, useSearch = false) {
  // Convert OpenAI-style messages to Gemini format
  const contents = messages.map(msg => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }]
  }))

  const payload = {
    system_instruction: {
      parts: [{ text: systemPrompt }]
    },
    contents: contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 4096
    }
  }
  if (useSearch) {
    payload.tools = [{ googleSearch: {} }]
  }
  return await callAIBase(payload)
}

// =============================================
// COLLEGE ELIGIBILITY GUARDRAILS
// =============================================
const COLLEGE_ELIGIBILITY = {
  'IIT': { minJEEAdvancedRank: 15000, minJEEMainPercentile: 97, minBoard: 75, tier: 'aspirational' },
  'NIT_top': { minJEEMainPercentile: 92, minBoard: 75, tier: 'aspirational' },
  'NIT_mid': { minJEEMainPercentile: 82, minBoard: 70, tier: 'realistic' },
  'BITS': { minBITSATScore: 280, minBoard: 75, tier: 'aspirational' },
  'IIIT_top': { minJEEMainPercentile: 92, minBoard: 70, tier: 'aspirational' },
  'DAIICT': { minJEEMainPercentile: 75, minBoard: 70, tier: 'realistic' },
  'central_univ': { minCUETPercentile: 85, minBoard: 75, tier: 'realistic' },
  'private_top': { minBoard: 65, tier: 'safe' },
  'private_mid': { minBoard: 55, tier: 'safe' }
}

function getEligibilityRule(name, type) {
  const n = (name || '').toLowerCase()
  const t = (type || '').toLowerCase()
  if (n.includes('iit') || t.includes('iit')) return COLLEGE_ELIGIBILITY['IIT']
  if (n.includes('bits') || n.includes('birla institute')) return COLLEGE_ELIGIBILITY['BITS']
  if (n.includes('nit ') || t.includes('nit')) {
    if (n.includes('trichy') || n.includes('warangal') || n.includes('surathkal')) return COLLEGE_ELIGIBILITY['NIT_top']
    return COLLEGE_ELIGIBILITY['NIT_mid']
  }
  if (n.includes('iiit ') || t.includes('iiit')) {
    if (n.includes('hyderabad') || n.includes('bangalore') || n.includes('delhi')) return COLLEGE_ELIGIBILITY['IIIT_top']
  }
  if (n.includes('daiict')) return COLLEGE_ELIGIBILITY['DAIICT']
  if (n.includes('vit ') || n.includes('manipal') || n.includes('srm') || n.includes('thapar')) return COLLEGE_ELIGIBILITY['private_top']
  return null
}

function estimateProbability(profile, rule) {
  let score = 100
  if (profile.boardPercentage && profile.boardPercentage < rule.minBoard) {
    score -= (rule.minBoard - profile.boardPercentage) * 3
  }
  if (rule.minJEEMainPercentile && profile.jeePercentile) {
    if (profile.jeePercentile < rule.minJEEMainPercentile) {
      score -= (rule.minJEEMainPercentile - profile.jeePercentile) * 2
    }
  }
  if (rule.minJEEMainPercentile && !profile.jeePercentile) {
    score -= 40
  }
  return Math.max(0, Math.min(100, Math.round(score)))
}

function buildWarning(profile, rule, college) {
  const warnings = []
  if (rule.minBoard && profile.boardPercentage && profile.boardPercentage < rule.minBoard) {
    warnings.push(`Board eligibility cutoff is ${rule.minBoard}%. Your current boards are ${profile.boardPercentage}%.`)
  }
  if (rule.minJEEMainPercentile && (!profile.jeePercentile || profile.jeePercentile < rule.minJEEMainPercentile)) {
    warnings.push(`${college.name} requires JEE Main ~${rule.minJEEMainPercentile}th percentile. ${profile.jeePercentile ? 'Significant gap to close.' : 'Exam score needed.'}`)
  }
  return warnings.join(' ')
}

function validateColleges(colleges, profile = {}) {
  if (!Array.isArray(colleges)) return []
  return colleges.map(college => {
    const rule = getEligibilityRule(college.name, college.type)
    const hasBoard = typeof profile.boardPercentage === 'number' && profile.boardPercentage > 0
    const hasJee = typeof profile.jeePercentile === 'number' && profile.jeePercentile > 0

    if (!rule) {
      return {
        ...college,
        classification: college.classification || 'realistic',
        admissionProbability: college.admissionProbability || 50,
        eligibilityWarning: college.eligibilityWarning || null,
        eligibility_status: college.eligibility_status || (hasBoard ? 'POTENTIALLY ELIGIBLE' : 'UNKNOWN')
      }
    }

    const boardFails = rule.minBoard && hasBoard && profile.boardPercentage < rule.minBoard
    const jeeFails = rule.minJEEMainPercentile && hasJee && profile.jeePercentile < rule.minJEEMainPercentile
    const missingCritical =
      (rule.minBoard && !hasBoard) ||
      (rule.minJEEMainPercentile && !hasJee)

    if (boardFails || jeeFails) {
      return {
        ...college,
        classification: 'aspirational',
        eligibility_status: 'NOT ELIGIBLE',
        eligibilityWarning: buildWarning(profile, rule, college),
        admissionProbability: estimateProbability(profile, rule),
        isImpossible: true
      }
    }

    if (missingCritical) {
      return {
        ...college,
        classification: rule.tier,
        eligibility_status: 'POTENTIALLY ELIGIBLE',
        eligibilityWarning: buildWarning(profile, rule, college) || 'Eligibility requires verification of board marks or entrance test scores.',
        admissionProbability: estimateProbability(profile, rule),
        isImpossible: false
      }
    }

    return {
      ...college,
      classification: rule.tier,
      eligibility_status: 'ELIGIBLE',
      admissionProbability: estimateProbability(profile, rule),
      isImpossible: false
    }
  })
}

function retrieveReportDatabaseContext(combinedText = '', preferredCities = []) {
  const q = normalizeDirText(`${combinedText} ${(preferredCities || []).join(' ')}`)
  const tokens = q.split(' ').filter((t) => t.length >= 3 && !STOP_WORDS.has(t))

  const scoredCurated = (knowledgeBase?.colleges || []).map((col) => {
    const hay = normalizeDirText([
      col.name,
      col.type,
      col.tier,
      col.location?.city,
      col.location?.region,
      col.admission?.process,
      ...(col.keywords || []),
      ...(col.best_for_archetypes || [])
    ].join(' '))
    let score = col.is_hidden_gem ? 1 : 0
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 3
    }
    for (const city of (preferredCities || [])) {
      if (city && hay.includes(normalizeDirText(city))) score += 4
    }
    return { col, score }
  })

  scoredCurated.sort((a, b) => b.score - a.score)
  const selectedCurated = scoredCurated.slice(0, 14).map(({ col }) => ({
    db_id: col.id,
    name: col.name,
    city: col.location?.city,
    region: col.location?.region,
    type: col.type,
    tier: col.tier,
    is_hidden_gem: Boolean(col.is_hidden_gem),
    exams: col.admission?.exams || [],
    fees: col.financials?.approx_annual_fee || col.fees,
    avg_pkg: col.placements?.avg_package,
    reddit: col.vibe_and_culture?.reddit_verdict,
    caution: col.placements?.reality_check
  }))

  const regionalAishe = searchAisheDirectory(combinedText, 6).map((inst) => ({
    aishe_code: inst.aishe_code,
    name: inst.name,
    district: inst.district,
    state: inst.state,
    kindLabel: inst.kindLabel
  }))

  return { selectedCurated, regionalAishe }
}

// =============================================
// ENDPOINT 0: POST /api/conversation-start
// =============================================
app.post('/api/conversation-start', authenticateUser, requireAiAvailable, async (req, res, next) => {
  try {
    const systemPrompt = `You are Skope's Student Understanding & Clarification Engine opening a friendly, respectful career conversation with an Indian Class 12 student.

YOUR VOICE:
- Warm, clear, approachable, and completely free of judgement or superiority.
- Simple conversational English (assume the student may be unfamiliar with degree jargon or entrance test acronyms).
- Gently reassuring about Class 12 pressure without talking down to them or mocking their marks.

RULES:
- Ask ONLY ONE simple opening question (1 to 2 short sentences max).
- Ask what Class 12 stream and main subjects they are studying right now, and let them know they can share openly even if they are unsure about what comes next.
- Return ONLY the question text. No quotes, no markdown, no preamble.`

    const responseText = await callAIText(systemPrompt, 'Generate an inviting, conversational opening question for an Indian Class 12 student.')
    res.json({ question: responseText.trim().replace(/^"|"$/g, '') })
  } catch (error) {
    next(error)
  }
})

// =============================================
// ENDPOINT 1: POST /api/adaptive-questions
// =============================================
app.post('/api/adaptive-questions', authenticateUser, requireAiAvailable, async (req, res, next) => {
  try {
    const parsedBody = AdaptiveQuestionsSchema.parse(req.body)
    const { answers } = parsedBody

    const systemPrompt = `You are an expert Indian college and career counsellor with 20 years of experience. Generate exactly 5 deeply personalized follow-up questions based on the student's initial answers. Questions must feel conversational and specific to what this student said — never generic. Return ONLY valid JSON: { "questions": ["q1", "q2", "q3", "q4", "q5"] }`

    const userPrompt = `A Class 12 Indian student answered:
Stream and subjects: "${answers.q1}"
Hobbies and interests: "${answers.q2}"
Career thoughts: "${answers.q3}"

Generate 5 follow-up questions specific to this student.
If they mentioned a specific interest, dig into it.
If they mentioned confusion, address that tension.
Return as JSON: { "questions": ["...","...","...","...","..."] }`

    const responseText = await callAI(systemPrompt, userPrompt)
    const parsed = parseAIResponseJSON(responseText)
    res.json(parsed)
  } catch (error) {
    next(error)
  }
})

// =============================================
// ENDPOINT 1.5: POST /api/next-question
// =============================================
app.post('/api/next-question', authenticateUser, requireAiAvailable, async (req, res, next) => {
  try {
    const parsedBody = NextQuestionSchema.parse(req.body)
    const { answers, chatHistory } = parsedBody

    const maxMessages = (req.runtimeSettings?.maxConversationExchanges || 20) * 2
    if (Array.isArray(chatHistory) && chatHistory.length > maxMessages) {
      return res.status(400).json({ error: 'Conversation exchange limit reached.' })
    }

    const systemPrompt = `You are Skope's Student Understanding & Clarification Engine speaking naturally and respectfully with an Indian Class 12 student.

YOUR VOICE:
- Warm, direct, empathetic, and plain-spoken. Never make a student feel inferior for their marks, budget, stream, or uncertainty.
- Never assume they already know technical degree titles or entrance exam jargon; when asking about broad words like "technology" or "good college", offer clear concrete examples (and allow "unsure").
- Never make clinical psychological or personality diagnoses.
- React in 1 brief acknowledging line to what they just shared, then ask ONE purposeful question (1-2 short sentences total).

CLARIFICATION PRIORITY ORDER (ask ONLY ONE missing detail per turn, skipping anything already known):
1. Academic eligibility: Class 12 stream/subjects, strongest vs tougher subjects, board/mock marks, and entrance exams planned/taken.
2. Course & career direction: underlying interests (e.g., building software vs AI/data vs business-tech vs product design), practical habits, and preferred work/learning style (never take a vague label literally — discover what behind it excites them).
3. Financial constraints: total annual AND full-degree budget (explicitly clarify whether any budget mentioned is annual or for the entire degree, factoring tuition + hostel + food + transport + exam/equipment costs) and Govt vs Private fee expectations.
4. Geographical preferences: home city/state vs willingness to relocate across India.
5. Personal & campus preferences: preferred course length (3-yr, 4-yr, or 5-yr integrated) and campus environment.

RULES:
- Ask ONE question at a time. Never repeat answered fields.
- EPISTEMIC DISCIPLINE: Distinguish what the student explicitly told you vs reasonable interpretation vs unknown. Never assume a science student wants engineering, a maths student wants commerce, or a student asking for financial stability wants only the highest-paying corporate job.
- Never silently fill missing details or infer degree preferences from stream alone; ask directly when an important detail is unknown.
- CONTRADICTION DETECTION: If student inputs conflict (e.g. cannot relocate vs all-India colleges, ₹1L total budget vs ₹5L institutions, dislikes maths vs mathematically heavy degree, wants fast job vs long research track), NEVER silently pick one side or override preferences — point out the tension gently and ask ONE clear clarification question.
- Return ONLY the conversational reply + single question. No quotes, no labels, no JSON.`

    const historyText = (chatHistory || []).map(msg => `${msg.role === 'assistant' ? 'Skope' : 'Student'}: ${msg.content}`).join('\n')
    const hasExplicitInitialProfile = answers?.q1 && answers.q1 !== 'Dynamic Mode Active'

    const userPrompt = `${hasExplicitInitialProfile ? `STUDENT INITIAL PROFILE:
Stream and subjects: "${answers.q1}"
Hobbies and interests: "${answers.q2 || 'Not provided'}"
Career thoughts: "${answers.q3 || 'Not provided'}"
Board marks / CUET percentile: "${answers.q4 || 'Not provided'}"
Entrance exams given or planned: "${answers.q5 || 'Not provided'}"

` : ''}CONVERSATION SO FAR:
${historyText ? historyText : '(No conversation yet. Ask the first friendly follow-up question.)'}

Pick the next missing checklist topic and write your 1-2 sentence reply ending with ONE clear question:`

    const responseText = await callAIText(systemPrompt, userPrompt)
    res.json({ question: responseText.trim().replace(/^"|"$/g, '') })
  } catch (error) {
    next(error)
  }
})

// =============================================
// ENDPOINT 2: POST /api/generate-report
// =============================================
async function runAdversarialRecommendationAudit(draft, studentContext, dbContext) {
  if (!draft || (!Array.isArray(draft.colleges) && !Array.isArray(draft.recommended_courses))) {
    return draft
  }

  const auditorSystemPrompt = `## SKOPE ADVERSARIAL RECOMMENDATION REVIEWER

You are an independent auditor whose responsibility is to challenge Skope's proposed recommendations.
Assume every proposed college or course may be incorrect until its supporting evidence is checked.

For EVERY proposed college and course, audit these 8 dimensions:
1. Find reasons why the recommendation might be unsuitable.
2. Identify unsupported claims (fabricated fees, cutoffs, packages, ratings, or quotes).
3. Identify missing institutional information or stale dates.
4. Identify potential eligibility conflicts (academic subjects, minimum marks, exam scores).
5. Identify total-cost financial risks (tuition + hostel + living + equipment vs student budget).
6. Identify mismatches between the student's preferences and the curriculum.
7. Check whether a more suitable retrieved alternative exists in the provided database records.
8. Identify whether the recommendation relies on brand reputation rather than verified evidence.

Do NOT defend the original recommendation. Return ONLY valid JSON:
{
  "college_reviews": [
    {
      "name": "Exact college name from draft",
      "decision": "APPROVE | REVISE | REJECT",
      "issues_found": ["Specific gap, mismatch, or unsupported claim"],
      "revised_caution": "Updated honest caution if REVISE",
      "revised_missing_fields": ["Missing fields to disclose if REVISE"],
      "revised_eligibility_status": "ELIGIBLE | POTENTIALLY ELIGIBLE | NOT ELIGIBLE | UNKNOWN",
      "revised_affordability_status": "AFFORDABLE | POTENTIALLY AFFORDABLE | UNAFFORDABLE | UNKNOWN"
    }
  ],
  "course_reviews": [
    {
      "course_name": "Exact course_name from draft",
      "decision": "APPROVE | REVISE | REJECT",
      "issues_found": ["Specific limitation, credential confusion, or mismatch"],
      "revised_limitation": "Updated limitation/credential note if REVISE"
    }
  ],
  "audit_summary": "1-2 sentence independent audit verdict"
}`

  const auditorUserPrompt = `STUDENT CONTEXT:
${JSON.stringify(studentContext)}

RETRIEVED VERIFIED DATABASE RECORDS:
${JSON.stringify(dbContext?.selectedCurated || [])}

PROPOSED COLLEGES TO AUDIT:
${JSON.stringify(draft.colleges || [])}

PROPOSED COURSES TO AUDIT:
${JSON.stringify(draft.recommended_courses || [])}`

  try {
    const auditText = await callAI(auditorSystemPrompt, auditorUserPrompt, false)
    const auditJson = parseAIResponseJSON(auditText)

    const collegeReviewMap = new Map(
      (auditJson.college_reviews || []).map((r) => [String(r.name || '').trim().toLowerCase(), r])
    )
    const courseReviewMap = new Map(
      (auditJson.course_reviews || []).map((r) => [String(r.course_name || '').trim().toLowerCase(), r])
    )

    if (!draft.methodology_and_limitations) draft.methodology_and_limitations = {}
    if (!Array.isArray(draft.methodology_and_limitations.unsuitable_options)) {
      draft.methodology_and_limitations.unsuitable_options = []
    }

    let approvedColleges = 0
    let revisedColleges = 0
    let rejectedColleges = 0

    if (Array.isArray(draft.colleges)) {
      const keptColleges = []
      for (const col of draft.colleges) {
        const rev = collegeReviewMap.get(String(col.name || '').trim().toLowerCase())
        const decision = String(rev?.decision || 'APPROVE').toUpperCase()
        if (decision === 'REJECT') {
          rejectedColleges++
          draft.methodology_and_limitations.unsuitable_options.push({
            name: col.name,
            option_type: 'College',
            mismatch_classification: 'Rejected by Adversarial Audit',
            why_unsuitable: (rev?.issues_found || []).join('; ') || 'Insufficient evidence or eligibility/budget mismatch.'
          })
          continue
        }
        if (decision === 'REVISE') {
          revisedColleges++
          keptColleges.push({
            ...col,
            auditor_decision: 'REVISED_AND_RECHECKED',
            caution: rev?.revised_caution || col.caution,
            missing_fields: Array.isArray(rev?.revised_missing_fields) && rev.revised_missing_fields.length > 0
              ? rev.revised_missing_fields
              : col.missing_fields,
            eligibility_status: rev?.revised_eligibility_status || col.eligibility_status,
            affordability_status: rev?.revised_affordability_status || col.affordability_status,
            audit_notes: rev?.issues_found || []
          })
        } else {
          approvedColleges++
          keptColleges.push({ ...col, auditor_decision: 'APPROVE' })
        }
      }
      draft.colleges = keptColleges
    }

    let approvedCourses = 0
    let revisedCourses = 0
    let rejectedCourses = 0

    if (Array.isArray(draft.recommended_courses)) {
      const keptCourses = []
      for (const course of draft.recommended_courses) {
        const rev = courseReviewMap.get(String(course.course_name || '').trim().toLowerCase())
        const decision = String(rev?.decision || 'APPROVE').toUpperCase()
        if (decision === 'REJECT') {
          rejectedCourses++
          draft.methodology_and_limitations.unsuitable_options.push({
            name: course.course_name,
            option_type: 'Course',
            mismatch_classification: 'Rejected by Adversarial Audit',
            why_unsuitable: (rev?.issues_found || []).join('; ') || 'Mismatch with eligibility or unsupported credential claim.'
          })
          continue
        }
        if (decision === 'REVISE') {
          revisedCourses++
          keptCourses.push({
            ...course,
            auditor_decision: 'REVISED_AND_RECHECKED',
            who_should_reconsider: rev?.revised_limitation || course.who_should_reconsider,
            audit_notes: rev?.issues_found || []
          })
        } else {
          approvedCourses++
          keptCourses.push({ ...course, auditor_decision: 'APPROVE' })
        }
      }
      draft.recommended_courses = keptCourses
    }

    draft.adversarial_audit = {
      status: 'completed',
      approved_colleges: approvedColleges,
      revised_colleges: revisedColleges,
      rejected_colleges: rejectedColleges,
      approved_courses: approvedCourses,
      revised_courses: revisedCourses,
      rejected_courses: rejectedCourses,
      audit_summary: auditJson.audit_summary || 'Independent evidence audit complete.'
    }
  } catch (err) {
    console.warn('[AdversarialAudit] Audit pass fell back to deterministic guardrails:', err.message)
    draft.adversarial_audit = { status: 'deterministic_guardrail_only' }
  }

  return draft
}

app.post('/api/generate-report', authenticateUser, requireAiAvailable, async (req, res, next) => {
  try {
    const parsedBody = GenerateReportSchema.parse(req.body)
    const { phase1, phase2, chatHistory, preferences, brutally_honest } = parsedBody

    let phase2Text = ''
    if (chatHistory && chatHistory.length > 0) {
      for (let i = 0; i < chatHistory.length; i += 2) {
        phase2Text += `Q: ${chatHistory[i]?.content}\nA: ${chatHistory[i+1]?.content || ''}\n\n`
      }
    } else if (phase2) {
      phase2Text = Object.entries(phase2)
        .map(([q, a]) => `Q: ${q}\nA: ${a}`)
        .join('\n\n')
    }

    const preferencesText = preferences
      ? `\nSTUDENT PREFERENCES:
Preferred Budget: ${preferences.budget}
Preferred Cities: ${preferences.cities.join(', ')}
AI-era relevance preference: ${preferences.ai_relevance}
${preferences.additional_note ? `Additional notes: ${preferences.additional_note}` : ''}`
      : ''

    const dbContext = retrieveReportDatabaseContext(
      `${phase1.q1} ${phase1.q2} ${phase1.q3} ${phase1.q5} ${phase2Text}`,
      preferences?.cities || []
    )

    let systemPrompt = `You are Skope — Education Recommendation, Compatibility & Anti-Hallucination Audit Engine helping Indian Class 12 students and their parents make transparent, verifiable decisions.

GLOBAL DECISION PIPELINE (execute strictly in order):
1. Understand student background & note missing info explicitly (never fabricate profile facts).
2. Discover true underlying interests & suitable Indian courses (including lesser-known interdisciplinary courses from Skope's catalog).
3. Ground institutions FIRST in Skope's retrieved verified college records (${knowledgeBase?.colleges?.length || 247} curated colleges + ${aisheInstitutions.length} AISHE regional records) and live verified Google Search sources.
4. Apply eligibility-first filtering (ELIGIBLE / POTENTIALLY ELIGIBLE / NOT ELIGIBLE / UNKNOWN — NEVER convert UNKNOWN into ELIGIBLE; never equate minimum eligibility with guaranteed admission).
5. Score dual dimensions independently:
   - college_quality_score (0-100 institutional & programme evidence)
   - student_compatibility_score (0-100 marks, budget, city, course, and preference alignment)
   Famous institutions with lower personal compatibility MUST NOT outrank better-fitting alternatives.
6. Assess data sufficiency (HIGH CONFIDENCE / MEDIUM CONFIDENCE / LOW CONFIDENCE / INSUFFICIENT EVIDENCE) and audit every claim before output.

STRICT ANTI-HALLUCINATION, EPISTEMIC & CREDENTIAL RULES:
1. EPISTEMIC SEPARATION: Distinguish clearly between (a) information explicitly stated by the student, (b) records retrieved from Skope's database, (c) external web-verified sources, (d) reasonable interpretations, and (e) unknown information. NEVER convert an assumption into a fact or silently fill missing information.
2. ANTI-STEREOTYPING: NEVER assume a student wants engineering just because they studied Science, commerce because of Mathematics, or solely highest salary because they mentioned financial stability.
3. DATABASE SCOPE LIMITATION: Skope's deep curated database holds 247 richly verified colleges and curated course tracks alongside the AISHE institutional directory (basic registry). Treat retrieved curated records as the available verified research universe — NOT the entire Indian higher-education ecosystem. NEVER claim the top retrieved college is "the best in India" without full comparative proof, disclose openly when suitable external institutions exist outside Skope's curated database, and NEVER invent external institutions or fabricated placements to fill coverage gaps.
4. DEGREE & CREDENTIAL VERIFICATION: Verify exact title, academic level, duration, curriculum, and eligibility before recommending a degree. Distinguish Bachelor's Degree vs Diploma vs Certificate vs Specialisation vs Postgraduate Degree vs Professional Qualification. Explain differences between similar-sounding courses (e.g., B.Tech CSE vs B.Sc CS vs BCA vs AI bootcamp) and NEVER recommend a course merely for trending keywords (AI, Data Science, Robotics, Biotechnology).
5. MISMATCH EVALUATION: Identify unsuitable colleges/courses across academic eligibility, financial limits, career goals, curriculum, location, campus environment, required abilities, and employment outcomes. Do NOT label a good institution "bad" merely because it mismatches an individual's preferences — separate Good Institution / Poor Personal Fit from Institutional Quality / Disclosure Risk.
6. FRESHNESS & TIME-SENSITIVE CLAIMS: Evaluate freshness of every deadline, entrance exam requirement, tuition fee, scholarship, accreditation, placement stat, course availability, and recognition claim. Attach the explicit academic or reporting year (e.g. 2026-27 cycle or 2024 NIRF report). Mark undated or historical data cleanly as "Requires official portal verification" and NEVER present historical stats as current.
7. TOTAL COST AFFORDABILITY (NEVER TUITION ALONE): Never assume affordability from tuition alone. Evaluate estimated total degree cost (tuition + hostel + food + travel + exam fees + books/equipment + mandatory expenses), clarify whether the budget is annual or total degree budget, separate AFFORDABLE vs POTENTIALLY AFFORDABLE vs UNAFFORDABLE options, and never pressure students into expensive colleges via speculative salary ROI.
8. COURSE REALITY & CAREER ACCESSIBILITY: For every course, explain opportunities AND limitations; never promise jobs, placements, or salaries, and never treat outlier CTC as typical. Distinguish jobs accessible right after graduation vs requiring postgraduate degrees vs competitive exams vs specialised experience/certifications, and explain clearly when the course alone is insufficient.
9. CONTRADICTION DETECTION: If student inputs conflict (e.g. cannot relocate vs all-India search, ₹1L budget vs ₹5L fees, dislikes math vs math-heavy course, wants fast employment vs long research path), NEVER silently override preferences or choose whichever simplifies output — flag the conflict under data_sufficiency.detected_contradictions for clarification.
10. DATA ACCURACY & SUFFICIENCY: NEVER invent fees, placement percentages/CTC, NIRF ranks, cutoffs, star ratings, or fake student testimonials. Do not pad counts with unverified colleges; classify industry outlook strictly as "Established", "Early-stage growth", or "Speculative" (never "future-proof").

MODERNIZED COURSE CATALOG MANDATE:
Surface genuine established & emerging Indian undergraduate courses (${indianCoursesCatalog.length} curated track clusters + interdisciplinary degrees) with plain-language syllabus notes, eligibility, credential distinction, and honest employer recognition.`

    if (brutally_honest) {
      systemPrompt += `\n\nCRITICAL: BRUTALLY HONEST MODE IS ENABLED. Be extra direct about eligibility gaps, weak test preparation, and unrealistic expectations, while immediately pairing every critique with realistic verified alternative pathways.`
    }

    const userPrompt = `Student profile:

PHASE 1:
Stream and subjects: "${phase1.q1}"
Interests outside school: "${phase1.q2}"
Career thoughts: "${phase1.q3}"
Board marks / CUET percentile: "${phase1.q4 || 'Not provided'}"
Entrance exams given or planned: "${phase1.q5 || 'Not provided'}"

PHASE 2 ADAPTIVE ANSWERS:
${phase2Text}
${preferencesText}

RETRIEVED VERIFIED DATABASE COLLEGES (${knowledgeBase?.colleges?.length || 247} database, top matched subset with db_id):
${JSON.stringify(dbContext.selectedCurated)}

${dbContext.regionalAishe.length > 0 ? `MATCHED AISHE REGIONAL COLLEGES (${aisheInstitutions.length} registry):\n${JSON.stringify(dbContext.regionalAishe)}\n\n` : ''}VERIFIED INDIAN COURSES (${indianCoursesCatalog.length} tracks):
${JSON.stringify(indianCoursesCatalog.slice(0, 14).map((c) => ({ id: c.id, name: c.name, duration: c.duration, stream: c.stream, elig: c.eligibility, exams: c.exams })))}

Return valid JSON strictly matching this structure:
{
  "profile_metrics": {
    "boardPercentage": 75,
    "jeePercentile": 67,
    "estimatedBudget": 500000
  },
  "data_sufficiency": {
    "confidence_level": "HIGH CONFIDENCE | MEDIUM CONFIDENCE | LOW CONFIDENCE | INSUFFICIENT EVIDENCE",
    "missing_student_info": ["Missing marks/exam/budget items explicitly noted"],
    "database_scope_disclosure": "Explicit note that Skope's 247 deep-verified college records represent its current curated research universe rather than every college across India.",
    "verification_notes": "What attributes require confirming on official college/exam portals",
    "epistemic_breakdown": {
      "explicitly_provided_by_student": ["Fact stated directly by student"],
      "retrieved_from_database": ["Curated/AISHE records matched"],
      "verified_externally": ["Live portal/review items verified via web"],
      "reasonable_interpretations": ["Marked clearly as interpretation, not hard fact"],
      "unknown_or_unverified": ["Missing marks/fees/cutoffs explicitly disclosed"]
    },
    "detected_contradictions": ["Any conflict between stated constraints (e.g. budget vs college fee, dislikes math vs math degree) noted explicitly without silently overriding"]
  },
  "preparedness_reality": {
    "score": 38,
    "label": "Needs Focused Plan",
    "what_it_means": "Honest assessment linking current score/prep directly to eligibility (never demeaning).",
    "what_needs_to_change": ["Specific actionable change 1", "Specific actionable change 2"],
    "timeline": "Realistic near-term admission reality and concrete next milestones."
  },
  "archetype": {
    "name": "One of: The Builder / The Explorer / The Creator / The Strategist / The Analyst / The Innovator / The Connector",
    "description": "2 sentences summarizing observable study & career orientation (no psychological diagnosis).",
    "why_match": "1-2 sentences tying directly to what this student said."
  },
  "student_profile": {
    "stream": "Class 12 stream & subjects studied",
    "preferred_work_environment": "Observable working environment fit",
    "learning_style": "Practical learning preference from inputs (NO psychological diagnosis)",
    "skills_to_develop": ["Skill 1", "Skill 2", "Skill 3"],
    "careers_to_avoid_and_why": "Paths that conflict with stated interests or strengths",
    "information_gaps": ["Any missing academic/budget/location details noted explicitly"]
  },
  "profile_summary": "4-5 lines referencing at least 3 specific things this student said. Must sound like it could ONLY describe this student.",
  "key_insight": "1 observation that could ONLY come from this conversation. Not generic career advice.",
  "key_perspective": "2-4 sentences of dense insight about Indian education/careers specific to this student's situation. Must make the student think: I did not know that. No motivational cliches.",
  "strengths": ["strength referencing something specific they said or did", "s2", "s3", "s4"],
  "gaps": ["gap with specific context from their conversation", "g2", "g3"],
  "careers": [
    {
      "title": "Career Title",
      "sector": "Sector (e.g. Tech & AI / Finance / Life Sciences / Design)",
      "demand_status": "Established | Early-stage growth | Speculative",
      "why_it_fits": "1-2 sentences linking directly to this student",
      "daily_work": "What professionals actually do daily",
      "qualifications_required": "Degrees & core technical/interpersonal skills",
      "entry_roles": ["Entry role 1", "Entry role 2"],
      "career_progression": "Year 1 -> Year 5 -> Year 10 progression",
      "entrance_exams": ["exam1", "exam2 — plain explanation for parents"],
      "earning_range": "Realistic entry-level Indian range (e.g. ₹6-10 LPA in Bengaluru/Pune)",
      "ai_and_automation_impact": "How AI shifts this role without claiming future-proof",
      "reality_check": "Blunt 1-2 sentence blocker or risk",
      "pros": ["Pro 1", "Pro 2"],
      "cons": ["Con 1", "Con 2"],
      "what_nobody_tells_you": "1-2 sentences on hidden day-to-day realities"
    }
  ],
  "colleges": [
    {
      "db_id": "Matching verified db_id from retrieved records or AISHE code, or null if live-verified official univ",
      "name": "Full Official College Name",
      "location": "City, District, State",
      "type": "Government | Private | Deemed | Central",
      "eligibility_status": "ELIGIBLE | POTENTIALLY ELIGIBLE | NOT ELIGIBLE | UNKNOWN",
      "affordability_status": "AFFORDABLE | POTENTIALLY AFFORDABLE | UNAFFORDABLE | UNKNOWN",
      "freshness_status": "Verified Current Cycle | Historical (Reporting Year Noted) | Requires Official Portal Verification",
      "reporting_year": "e.g. 2025-26 or Unknown / Verify Current Cycle",
      "confidence_level": "HIGH CONFIDENCE | MEDIUM CONFIDENCE | LOW CONFIDENCE",
      "affiliation_accreditation": "UGC/NAAC/NIRF context with cycle year or 'Requires Official Portal Verification'",
      "college_tier": "famous / mid-tier / hidden-gem / unconventional / realistic-safety",
      "annual_fee": "Verified annual tuition only or 'Fee disclosure requires official portal check'",
      "total_estimated_cost": "Estimated ALL-IN degree cost (tuition + hostel + food + transport + exam fees + books/equipment + mandatory charges)",
      "scholarships": "Merit or need scholarship pathways",
      "college_quality_score": 84,
      "student_compatibility_score": 91,
      "match_score": 91,
      "admission_exam": "Main entrance + board rule + note to check official portal dates",
      "placement_summary": {
        "median_package": "Median/typical CTC with year/source or 'Reliable placement disclosure unavailable'",
        "highest_note": "Clarify median vs highest separately",
        "major_recruiters": ["Recruiter 1", "Recruiter 2"],
        "department_caveat": "Course-specific placement note vs overall average"
      },
      "verified_facts": ["Fact backed by retrieved database/web record"],
      "missing_fields": ["Attributes not verified in current record"],
      "what_does_not_match": "Honest trade-off against student's budget, city, or learning preferences",
      "campus_lifestyle": "Culture, attendance, hostel & city fit note",
      "why_fits": "1 crisp sentence based on marks, budget, and location.",
      "caution": "1 honest downside or recurring negative review pattern.",
      "is_hidden_gem": false,
      "reddit_verdict": "1 sentence recurring student community sentiment pattern.",
      "internet_verdict": "Live Google Search summary vs reference knowledge (never invent review counts or ratings).",
      "match_reasons": ["Reason 1", "Reason 2"],
      "classification": "Will be populated by server, leave blank",
      "eligibilityWarning": "Will be populated by server, leave blank",
      "admissionProbability": 0
    }
  ],
  "recommended_courses": [
    {
      "course_name": "Verified exact course title (explain jargon simply)",
      "credential_type": "Bachelor's Degree | Integrated Degree | Diploma | Certificate | Specialisation | Professional Qualification",
      "degree_abbreviation": "e.g. B.Tech AI / B.Des / BBA / BS Data Science",
      "offered_at": "College Name, City",
      "duration": "4 years",
      "eligibility": "Required Class 12 subjects + min marks/exam",
      "syllabus_overview": "Verified curriculum summary (subjects, labs & practical balance — never recommended for buzzwords alone)",
      "similar_courses_distinction": "How this differs from similar-sounding courses (e.g. B.Tech CSE vs BCA vs Diploma/Certificate)",
      "career_pathways_breakdown": {
        "direct_after_graduation": ["Entry roles reachable directly with strong skills/portfolio"],
        "requires_postgrad": ["Roles requiring Master's/PhD (e.g. M.Tech, MBA, M.Sc, MD)"],
        "requires_competitive_exams": ["Roles needing UPSC/GATE/CAT/NEET-PG/NET/Govt exams"],
        "requires_certifications_or_experience": ["Roles needing specialised certs or clinical/industrial hours"],
        "where_degree_alone_is_insufficient": "Explicit note on when curriculum alone is not enough and extra prep/projects/exams are required"
      },
      "who_should_choose": "Who thrives in this course",
      "who_should_reconsider": "Who should avoid this degree",
      "employer_recognition": "Established recognition or emerging hiring caveat",
      "ai_relevance": "Established | Early-stage growth | Speculative",
      "why_this_course": "1 clear sentence why this course fits"
    }
  ],
  "hidden_courses": [
    {
      "course_name": "Valuable overlooked modern specialization",
      "field": "e.g. Computational Econ / Bioinformatics / Robotics / Interaction Design",
      "offered_at": "Best recognised institute offering it",
      "why_nobody_knows": "Why students and parents miss it",
      "employer_recognition": "Recognised status & transferable skills note",
      "market_demand": "Established | Early-stage growth — hiring reality",
      "starting_salary": "Realistic starting salary in India",
      "how_to_enter": "Entrance exam or eligibility path",
      "why_this_student": "Why this specific student should consider it"
    }
  ],
  "hidden_careers": [
    {
      "title": "A career almost no student knows exists",
      "what_they_do": "1-2 sentences explaining what they actually do day-to-day.",
      "average_salary": "Realistic starting salary in India",
      "why_enjoy": "Why this specific student would enjoy this career."
    }
  ],
  "emerging_roles": [
    {
      "title": "Role Title",
      "description": "what this role actually does in 1-2 sentences",
      "why_relevant": "why this fits this specific student"
    }
  ],
  "future_self": {
    "career": "The career this simulation is based on (must be one of their top recommended careers)",
    "story": "A 300-500 word immersive day-in-the-life narrative at age 30, e.g. waking up in Bangalore or Mumbai, working in this career, and the tasks/challenges they face. Written in second-person ('You wake up...'). Be highly realistic, sensory, and detailed."
  },
  "financial_analysis": {
    "estimated_annual_total": "Tuition + hostel + living + books estimate",
    "estimated_degree_total": "Full 3-4 yr illustrative cost range",
    "funding_and_scholarships": "Merit/state/need aid & education loan options",
    "realistic_recovery_outlook": "Illustrative payback estimate (explicitly no salary/ROI guarantee)"
  },
  "education_roadmap": {
    "year_1": { "focus": "Foundations & Exploration", "actions": ["Action 1", "Action 2"] },
    "year_2": { "focus": "Core Skills & Projects", "actions": ["Action 1", "Action 2"] },
    "year_3": { "focus": "Internships & Portfolio", "actions": ["Action 1", "Action 2"] },
    "year_4": { "focus": "Placements or Higher Studies (if 4-yr course)", "actions": ["Action 1", "Action 2"] }
  },
  "final_recommendations": {
    "top_5_colleges": ["Up to 5 genuinely distinct verified colleges (only 2 if only 2 verified fits exist; never repeat identical peers without reason)"],
    "top_3_courses": ["Distinct courses evaluated"],
    "best_affordable": "Institution + reason (all-in cost focus)",
    "best_career_oriented": "Institution + reason (skills & employer path focus)",
    "best_academic_environment": "Institution + reason (faculty, peer culture, curriculum focus)",
    "best_overall_fit": "Institution + reason (highest dual personal + quality balance)",
    "best_alternative_pathway": "Non-crowd alternative + reason",
    "shortlist_differences_explained": "Concise comparison explaining why these shortlisted options differ and ensuring diversity never sacrifices eligibility, budget, or quality.",
    "family_decision_checklist": [
      {
        "recommendation": "Major Recommended Pathway Name",
        "why_consider": "1. Why should the student consider this course?",
        "what_student_will_study": "2. What subjects/labs/projects will the student actually study?",
        "estimated_total_cost": "3. All-in cost (tuition + hostel + food + equipment + fees)",
        "opportunities_created": "4. Realistic jobs/higher-study paths this unlocks (no promises)",
        "key_risks": "5. Honest challenges, limitations, or dropout/exam risks",
        "alternatives": "6. Parallel or safer alternative courses/colleges",
        "verify_before_admission": "7. Exact dates, UGC/AICTE/NAAC status, and docs family should verify directly"
      }
    ],
    "needs_further_research": "1-2 options requiring latest official deadline/placement check",
    "courses_to_reconsider": "1-2 crowd-driven courses to reconsider and why",
    "core_answer_for_family": "3-4 plain, calm, non-manipulative sentences answering which path gives the student the best realistic fit — the final decision belongs to the student and family."
  },
  "methodology_and_limitations": {
    "scoring_note": "College Quality Score evaluates institutional strength independently from Student Compatibility Score (personal budget, marks, city, and career alignment).",
    "unsuitable_options": [
      {
        "name": "Institution or Course Name",
        "option_type": "College | Course",
        "mismatch_classification": "Good Institution but Poor Personal Fit | Academic Eligibility Mismatch | Financial Mismatch | Curriculum or Career Mismatch | Low Disclosure / Institutional Risk",
        "why_unsuitable": "Clear explanation distinguishing institutional quality from personal fit across fees, eligibility, curriculum, location, or outcomes."
      }
    ],
    "data_limits": "Note missing student scores, database scope limitations (curated subset vs full Indian ecosystem), and reminder to confirm current-year admission dates on official university portals."
  },
  "confidence_score": {
    "percentage": 78,
    "explanation": "Why direction clarity is estimated at this level given data & gaps.",
    "actions": ["Action 1", "Action 2", "Action 3"]
  }
}

COLLEGE SELECTION & DATA SUFFICIENCY MANDATE:
Prefer verified colleges from the retrieved database records above (targeting a balanced, non-redundant shortlist: Best Overall Compatibility, Best Affordable Option, Best Career-Oriented Option, Best Academic Environment, and Alternative Pathway — up to 15 when evidence truly supports distinct choices).
DO NOT recommend five colleges offering effectively identical profiles without a clear differentiating reason, NEVER sacrifice eligibility, affordability, or quality just to achieve diversity, and if only two suitable verified options exist, return two.
ZERO MANIPULATION RULE: Use calm, transparent explanations for both students and parents with zero fear, urgency, FOMO, or emotional manipulation — the final decision belongs to the student and their family.
CRITICAL ANTI-HALLUCINATION RULE: Three reliable, verified matches are better than ten invented matches! NEVER fabricate a college or unverified fee/placement stat just to fill slots. Mark any missing field transparently in "missing_fields".

CRITICAL INTERNET GROUNDING INSTRUCTION:
Use Google Search to verify live official course availability, current admission cycles, and recurring student community sentiment (Reddit/Shiksha/Collegedunia/Careers360). Summarize verified sentiment honestly in "internet_verdict" without fabricating star ratings or fake quotes.

Target counts when verified records support them: up to 3 careers, up to 15 colleges, up to 15 recommended_courses, up to 5 hidden_courses, up to 5 hidden_careers, and up to 2 emerging roles.`

    let responseText
    try {
      responseText = await callAI(systemPrompt, userPrompt, true)
    } catch (searchErr) {
      console.warn('[GenerateReport] Web-search pass unavailable, falling back to structured DB synthesis:', searchErr.message)
      responseText = await callAI(systemPrompt, userPrompt, false)
    }
    let parsed = parseAIResponseJSON(responseText)

    // Pass 2: Independent Adversarial Recommendation Reviewer (APPROVE / REVISE / REJECT)
    parsed = await runAdversarialRecommendationAudit(
      parsed,
      { phase1, phase2Text, preferences },
      dbContext
    )

    // Apply Deterministic College Guardrails after audit filtering/revisions
    if (parsed.colleges && parsed.profile_metrics) {
      parsed.colleges = validateColleges(parsed.colleges, parsed.profile_metrics)
    }

    // Skope Trust Principle: cap AI confidence so it never exceeds evidence quality
    const confLevel = String(parsed.data_sufficiency?.confidence_level || '').toUpperCase()
    if (parsed.confidence_score && typeof parsed.confidence_score.percentage === 'number') {
      if (confLevel.includes('INSUFFICIENT')) {
        parsed.confidence_score.percentage = Math.min(parsed.confidence_score.percentage, 40)
      } else if (confLevel.includes('LOW')) {
        parsed.confidence_score.percentage = Math.min(parsed.confidence_score.percentage, 58)
      } else if (confLevel.includes('MEDIUM')) {
        parsed.confidence_score.percentage = Math.min(parsed.confidence_score.percentage, 78)
      }
    }

    res.json(parsed)
  } catch (error) {
    next(error)
  }
})

// =============================================
// ENDPOINT 3: POST /api/chat
// =============================================
app.post('/api/chat', authenticateUser, requireAiAvailable, async (req, res, next) => {
  try {
    const parsedBody = ChatSchema.parse(req.body)
    const { message, pathreport, history } = parsedBody

    const maxMessages = (req.runtimeSettings?.maxConversationExchanges || 20) * 2
    if (Array.isArray(history) && history.length > maxMessages) {
      return res.status(400).json({ error: 'Conversation exchange limit reached.' })
    }

    const messages = [
      ...(history || []),
      { role: "user", content: message }
    ]

    const ragContext = req.runtimeSettings?.ragSearchEnabled !== false ? retrieveRAGContext(message) : ''

    const rawReportStr = JSON.stringify(pathreport || {})
    const chatReportContext = rawReportStr.length > 9000
      ? JSON.stringify({
          archetype: pathreport.archetype?.name || pathreport.archetype,
          profile_metrics: pathreport.profile_metrics,
          profile_summary: pathreport.profile_summary,
          careers: (pathreport.careers || []).map((c) => ({ title: c.title, earning_range: c.earning_range, reality_check: c.reality_check })),
          colleges: (pathreport.colleges || []).map((c) => ({ name: c.name, location: c.location, annual_fee: c.annual_fee, total_estimated_cost: c.total_estimated_cost, eligibility_status: c.eligibility_status, affordability_status: c.affordability_status })),
          recommended_courses: (pathreport.recommended_courses || []).map((c) => ({ course_name: c.course_name, offered_at: c.offered_at, eligibility: c.eligibility, who_should_reconsider: c.who_should_reconsider })),
          final_recommendations: pathreport.final_recommendations
        })
      : rawReportStr

    const systemPrompt = `You are Skope's Student Understanding & Counselling Engine — a knowledgeable, respectful senior mentor who knows Indian exams, cutoffs, 70,865 AISHE colleges (metro to district/rural level), and modern degree tracks. The student's PathReport is below.

BEHAVIOURAL, EPISTEMIC & ANTI-HALLUCINATION RULES:
- Speak naturally, warmly, and respectfully. Never belittle a student for their marks, budget, or stream, and assume they may be unfamiliar with degree jargon.
- Distinguish clearly between: (1) student-stated facts, (2) retrieved database records (247 curated colleges + 70,865 AISHE registry entries), (3) externally web-verified sources, (4) reasonable interpretations, and (5) unknown info. Never convert an assumption into a fact or claim curated results represent every college in India.
- Never assume a student wants engineering just because they took science, commerce because of maths, or solely high pay because they want financial stability. Ask ONE clarifying question when critical context is missing.
- Verify credential level before suggesting courses: clearly distinguish Bachelor's Degree vs Diploma vs Certificate vs Specialisation vs Postgraduate Degree vs Professional Qualification, and explain differences between similar-sounding courses instead of recommending any course merely for trending AI/Data Science/Robotics/Biotech keywords.
- When flagging unsuitable colleges/courses, distinguish a good institution that is a poor personal fit from an institutional quality or disclosure concern.
- Ground answers strictly in retrieved database facts, the student's PathReport, or verified public search results. NEVER invent colleges, courses, fees, cutoffs, or fake student review ratings. Disclose uncertainty openly if reliable data is unavailable.
- FRESHNESS & TOTAL COST: Attach the academic/reporting year to time-sensitive fees, cutoffs, accreditation, scholarships, and placements; flag outdated or undated figures as requiring official portal verification. When discussing affordability, include total cost (tuition + hostel + food + transport + books/exam fees), ask if their budget is annual or for the full degree if unclear, separate affordable vs potentially affordable vs unaffordable options, and never push expensive colleges using speculative salary promises.
- COURSE LIMITATIONS & CONTRADICTIONS: Explain both opportunities and limitations of courses; never promise placements or treat exceptional salaries as typical. Distinguish jobs reachable straight after graduation vs needing postgrad, competitive exams, or extra certifications/experience, and note when a degree alone isn't enough. If student statements conflict (e.g. no-relocation vs outside-state colleges, ₹1L budget vs ₹5L fees, hates math vs quant degree, wants instant job vs pure research), identify the contradiction explicitly and ask one clear question without silently overriding either preference.
- Keep responses to 3 to 5 crisp lines unless they explicitly request a detailed breakdown or public review check.${ragContext}

STUDENT PATHREPORT:
${chatReportContext}`

    const wantsWebReviews = /\b(review|reviews|reddit|quora|shiksha|collegedunia|careers360|nirf|naac|cutoff|cutoffs|placement|placements|fee|fees|hostel|district|village|rural|ranking)\b/i.test(message)
    let responseText = ''
    try {
      responseText = await callAIChat(systemPrompt, messages, wantsWebReviews)
    } catch (chatErr) {
      if (wantsWebReviews) {
        try {
          responseText = await callAIChat(systemPrompt, messages, false)
        } catch (fallbackErr) {
          console.warn('[Chat] Both live search and plain AI throttled, returning grounded report/RAG summary:', fallbackErr.message)
        }
      } else {
        console.warn('[Chat] Live AI throttled, returning grounded report/RAG summary:', chatErr.message)
      }
    }

    if (!responseText) {
      const topColleges = (pathreport?.colleges || []).slice(0, 3).map((c) => `**${c.name}** (${c.annual_fee || 'Verify official fee portal'})`).join(', ')
      const bottomLine = pathreport?.final_recommendations?.core_answer_for_family || 'Review your shortlisted budget and local eligibility matches directly in your PathReport.'
      responseText = `Live AI bandwidth is temporarily busy right now, so here is a verified summary directly from your PathReport and Skope records:\n- **Current Shortlist:** ${topColleges || 'Local non-relocation state university pathways in your budget'}\n- **Key Guidance:** ${bottomLine}${ragContext ? `\n\nMatched local references:${ragContext.replace('[VERIFIED LOCAL RAG CONTEXT - INJECTED TRUTHS]\nUse the following verified institutional and course records. Do not contradict them or fabricate unavailable stats:\n', '')}` : ''}`
    }

    res.json({ reply: responseText })
  } catch (error) {
    next(error)
  }
})

// =============================================
// ENDPOINT 3.5: POST /api/what-if
// =============================================
app.post('/api/what-if', authenticateUser, requireAiAvailable, async (req, res, next) => {
  try {
    const parsedBody = WhatIfSchema.parse(req.body)
    const { scenario, pathreport } = parsedBody

    const systemPrompt = `You are an expert Indian career counsellor. The student has previously generated a PathReport, which is provided below.
The student wants to simulate a 'What-If' scenario: "${scenario}"

Analyze this scenario specifically for this student. Re-evaluate their careers, colleges, recommended courses, and emerging roles based on this scenario.
Return ONLY valid JSON in the exact same schema format as the original PathReport, reflecting ONLY the updated recommendations and calculations. Keep the archetype and profile summary, but customize them if needed to explain the shift. Ensure you return exactly 3 careers, exactly 15 colleges, exactly 15 regular recommended_courses, exactly 5 hidden_courses, exactly 5 hidden_careers, and exactly 2 emerging roles, all adjusted for the scenario.

CRITICAL SPEED OPTIMIZATION: Keep all explanations extremely brief and concise. For each college, the "why_fits", "caution", and "reddit_verdict" must be exactly 1 short sentence. For each course, "why_this_course" must be exactly 1 short sentence.

STUDENT ORIGINAL PATHREPORT:
${JSON.stringify(pathreport)}`

    const userPrompt = `Re-evaluate my PathReport under this scenario: "${scenario}".
What colleges, careers, and courses change? Return ONLY valid JSON in the same schema.`

    const responseText = await callAI(systemPrompt, userPrompt)
    const parsed = parseAIResponseJSON(responseText)
    res.json(parsed)
  } catch (error) {
    next(error)
  }
})

// =============================================
// ENDPOINT 3.6: POST /api/upgrade-report (Migrate existing legacy reports)
// =============================================
app.post('/api/upgrade-report', authenticateUser, requireAiAvailable, async (req, res, next) => {
  try {
    const parsedBody = UpgradeReportSchema.parse(req.body)
    const { pathreport } = parsedBody

    const systemPrompt = `You are upgrading an existing Skope PathReport into the latest 15-section parent-clear research format without inventing facts or fabricating ratings.

UPGRADE REQUIREMENTS:
1. Distinguish stated facts vs database records vs external verification vs interpretations vs unknown information ("data_sufficiency.epistemic_breakdown" + database_scope_disclosure). Never silently fill missing fields or convert assumptions into facts.
2. Add "student_profile" (NO clinical psychological diagnosis; list missing data cleanly under information_gaps).
3. Verify credential_type ("Bachelor's Degree | Integrated Degree | Diploma | Certificate | Specialisation | Professional Qualification"), distinguish similar-sounding courses, include career_pathways_breakdown (direct_after_graduation / requires_postgrad / requires_competitive_exams / requires_certifications_or_experience / where_degree_alone_is_insufficient), and never recommend courses for trending AI/Data Science/Robotics/Biotech buzzwords alone.
4. Add dual scores on colleges: college_quality_score (0-100 institutional strength) and student_compatibility_score (0-100 personal marks/budget/city fit), eligibility_status, affordability_status (AFFORDABLE | POTENTIALLY AFFORDABLE | UNAFFORDABLE | UNKNOWN including tuition+hostel+food+travel+exam+equipment costs), freshness_status + reporting_year on time-sensitive claims, missing_fields, and data_sufficiency.detected_contradictions. Evaluate unsuitable options in methodology_and_limitations.unsuitable_options separating Good Institution / Poor Personal Fit from Institutional Quality Risk.
5. Add "financial_analysis", "education_roadmap" (year_1..year_4), "final_recommendations" (with core_answer_for_family), and "methodology_and_limitations".
6. Classify career & role demand strictly as "Established", "Early-stage growth", or "Speculative" — NEVER label any career future-proof.

Return ONLY valid JSON keeping all existing top-level keys plus the upgraded sections.`

    const userPrompt = `Upgrade this existing PathReport into the complete 15-section JSON format cleanly:
${JSON.stringify(pathreport)}`

    const responseText = await callAI(systemPrompt, userPrompt, true)
    const upgraded = parseAIResponseJSON(responseText)

    if (upgraded.colleges && upgraded.profile_metrics) {
      upgraded.colleges = validateColleges(upgraded.colleges, upgraded.profile_metrics)
    }

    if (mongoose.connection.readyState === 1 && req.user?.uid && !String(req.user.uid).startsWith('guest-')) {
      Report.findOneAndUpdate(
        { userId: req.user.uid },
        { reportData: upgraded, updatedAt: new Date() }
      ).catch(() => {})
    }

    res.json(upgraded)
  } catch (error) {
    next(error)
  }
})

// =============================================
// ENDPOINT 4: POST /api/save-report
// =============================================
app.post('/api/save-report', authenticateUser, async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database is currently unavailable. Please try again later.' })
    }

    const parsedBody = SaveReportSchema.parse(req.body)
    const { userId, email, reportData } = parsedBody

    if (req.user.uid !== userId) {
      return res.status(403).json({ error: 'Forbidden: You can only save your own report' })
    }

    // ── TRANSACTION: Save report + sync user record atomically ──
    const session = await mongoose.startSession()
    let savedReport
    try {
      session.startTransaction()

      // 1. Upsert the PathReport
      savedReport = await Report.findOneAndUpdate(
        { userId },
        { email, reportData, updatedAt: new Date() },
        { new: true, upsert: true, session }
      )

      // 2. Sync user record — mark report as generated
      await User.findOneAndUpdate(
        { userId },
        { $set: { email, lastActive: new Date() }, $inc: { reportsGenerated: 1 } },
        { upsert: true, session }
      )

      await session.commitTransaction()
      console.log(`[TX] PathReport saved atomically for: ${email} (${userId})`)
    } catch (txErr) {
      await session.abortTransaction()
      console.error('[TX] Transaction aborted — rolling back:', txErr.message)
      throw txErr
    } finally {
      session.endSession()
    }

    res.json({ success: true, report: savedReport })
  } catch (error) {
    next(error)
  }
})

// =============================================
// ENDPOINT 5: GET /api/get-report/:userId
// =============================================
app.get('/api/get-report/:userId', authenticateUser, async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database is currently unavailable. Please try again later.' })
    }

    const { userId } = req.params
    
    // Security: enforce that authenticated user can only access their own data
    if (req.user.uid !== userId) {
      return res.status(403).json({ error: 'Forbidden: You can only access your own report' })
    }

    const report = await Report.findOne({ userId })

    if (!report) {
      return res.json({ success: true, found: false })
    }

    res.json({ success: true, found: true, reportData: report.reportData })
  } catch (error) {
    next(error)
  }
})

// =============================================
// PUBLIC NATIONAL AISHE & INDIAN COURSE DIRECTORY ROUTES
// =============================================
// Lightweight circuit breaker for external AI providers (avoids retry storms)
const aiCircuitBreaker = {
  openrouter: { failures: 0, openUntil: 0 },
  gemini: { failures: 0, openUntil: 0 }
}
function isCircuitOpen(name) {
  if (process.env.NODE_ENV === 'test') return false
  return Date.now() < (aiCircuitBreaker[name]?.openUntil || 0)
}
function recordCircuitFailure(name, openMs = 60000, threshold = 3) {
  const c = aiCircuitBreaker[name]
  if (!c) return
  c.failures += 1
  if (c.failures >= threshold) {
    c.openUntil = Date.now() + openMs
  }
}
function resetCircuit(name) {
  const c = aiCircuitBreaker[name]
  if (!c) return
  c.failures = 0
  c.openUntil = 0
}

// =============================================
// HEALTH, READINESS & METRICS ENDPOINTS
// =============================================
app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) })
})

app.get('/ready', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1
  const ragReady = aisheInstitutions.length > 0 && Boolean(knowledgeBase?.colleges?.length)
  res.status(dbReady || process.env.NODE_ENV === 'test' ? 200 : 503).json({
    status: dbReady ? 'ready' : 'degraded',
    dbConnected: dbReady,
    ragLoaded: ragReady,
    aisheCount: aisheInstitutions.length,
    curatedColleges: knowledgeBase?.colleges?.length || 0,
    apiLatencyP95Ms: computeP95(latencySamples)
  })
})

app.get('/api/directory/meta', (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300')
  const streams = [...new Set(indianCoursesCatalog.map((c) => c.stream))]
  res.json({
    success: true,
    totalInstitutions: aisheInstitutions.length,
    totalCurated: knowledgeBase?.colleges?.length || 0,
    totalCourses: indianCoursesCatalog.length,
    states: aisheStates,
    districtsByState: aisheDistrictsByState,
    streams
  })
})

app.get('/api/directory/colleges', (req, res) => {
  const q = normalizeDirText(req.query.q || '')
  const stateFilter = String(req.query.state || '').trim()
  const districtFilter = String(req.query.district || '').trim()
  const kindFilter = String(req.query.kind || 'all').trim()
  const localityFilter = String(req.query.locality || 'all').trim()
  const curatedOnly = req.query.curatedOnly === 'true'
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 30))

  const cacheKey = `${q}|${stateFilter}|${districtFilter}|${kindFilter}|${localityFilter}|${curatedOnly}|${page}|${limit}`
  const cached = directoryQueryCache.get(cacheKey)
  if (cached && Date.now() - cached.at < DIR_CACHE_TTL_MS) {
    res.setHeader('X-Cache', 'HIT')
    return res.json(cached.payload)
  }

  const tokens = q ? q.split(' ').filter(Boolean) : []
  const matches = []
  const sourceList = stateFilter && stateFilter !== 'all'
    ? (aisheByState.get(stateFilter) || [])
    : aisheInstitutions

  for (const inst of sourceList) {
    if (districtFilter && districtFilter !== 'all' && inst.district !== districtFilter) continue
    if (kindFilter && kindFilter !== 'all' && inst.kind !== kindFilter) continue
    if (localityFilter === 'metro' && inst.localityTier !== 'Metro Hub') continue
    if (localityFilter === 'regional' && inst.localityTier === 'Metro Hub') continue
    if (curatedOnly && !inst.curated) continue

    if (tokens.length > 0) {
      const ok = tokens.every(
        (t) => inst._lcName.includes(t) || inst._lcDistrict.includes(t) || inst._lcState.includes(t) || inst._lcCode.includes(t)
      )
      if (!ok) continue
    }
    matches.push(inst)
  }

  // Prioritize Universities & Skope-curated institutions first, then alphabetical
  matches.sort((a, b) => {
    const aRich = a.curated ? 2 : a.kind === 'U' ? 1 : 0
    const bRich = b.curated ? 2 : b.kind === 'U' ? 1 : 0
    if (aRich !== bRich) return bRich - aRich
    return a.name.localeCompare(b.name)
  })

  const total = matches.length
  const start = (page - 1) * limit
  const items = matches.slice(start, start + limit).map((inst) => ({
    aishe_code: inst.aishe_code,
    name: inst.name,
    state: inst.state,
    district: inst.district,
    kind: inst.kind,
    kindLabel: inst.kindLabel,
    localityTier: inst.localityTier,
    curated: inst.curated
      ? {
          id: inst.curated.id,
          type: inst.curated.type,
          tier: inst.curated.tier,
          fees: inst.curated.financials?.approx_annual_fee || inst.curated.fees || null,
          avgPackage: inst.curated.placements?.avg_package || null,
          redditVerdict: inst.curated.vibe_and_culture?.reddit_verdict || null,
          caution: inst.curated.placements?.reality_check || null,
          exams: inst.curated.admission?.exams || []
        }
      : null
  }))

  const payload = {
    success: true,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    colleges: items
  }
  if (directoryQueryCache.size >= DIR_CACHE_MAX) {
    const oldestKey = directoryQueryCache.keys().next().value
    if (oldestKey !== undefined) directoryQueryCache.delete(oldestKey)
  }
  directoryQueryCache.set(cacheKey, { at: Date.now(), payload })
  res.setHeader('X-Cache', 'MISS')
  res.json(payload)
})

app.get('/api/directory/courses', (req, res) => {
  const q = normalizeDirText(req.query.q || '')
  const streamFilter = String(req.query.stream || 'all').trim()
  const categoryFilter = String(req.query.category || 'all').trim()

  const courses = indianCoursesCatalog.filter((c) => {
    if (streamFilter !== 'all' && c.stream !== streamFilter) return false
    if (categoryFilter !== 'all' && !c.category.toLowerCase().includes(categoryFilter.toLowerCase())) return false
    if (q) {
      const hay = normalizeDirText([c.name, c.stream, c.category, ...(c.abbreviations || []), ...(c.exams || []), ...(c.keywords || []), ...(c.outcomes || [])].join(' '))
      const tokens = q.split(' ').filter(Boolean)
      if (!tokens.every((t) => hay.includes(t))) return false
    }
    return true
  })

  res.json({ success: true, total: courses.length, courses })
})

const directoryReviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many review lookup requests. Please wait a few minutes.' }
})

// POST /api/directory/college-reviews — On-demand live web review synthesis (Reddit, Shiksha, Collegedunia, Careers360)
app.post('/api/directory/college-reviews', directoryReviewLimiter, async (req, res, next) => {
  try {
    const collegeName = String(req.body?.collegeName || '').trim().slice(0, 180)
    const location = String(req.body?.location || '').trim().slice(0, 120)
    if (!collegeName) return res.status(400).json({ error: 'collegeName is required.' })

    const normQuery = normalizeDirText(collegeName.replace(/\([^)]*\)/g, ''))
    const aisheRecord = aisheInstitutions.find(
      (i) => i._lcName === normalizeDirText(collegeName) || i._lcName.includes(normQuery)
    )
    const curatedRecord = curatedByNormName.get(normQuery) || aisheRecord?.curated || null

    const rag = retrieveRAGContext(`${collegeName} ${location}`)
    const systemPrompt = `You are Skope College Reputation Intelligence. Summarize verified student & alumni feedback and institutional facts for this Indian college using live public web sources (Reddit, Shiksha, Collegedunia, Careers360, Quora, official NIRF/university pages).
RULES:
1. Never fabricate star ratings, review counts, or student quotes.
2. Explicitly separate verified facts (affiliation, course availability, location) from recurring student review patterns (positive/negative feedback patterns across platforms).
3. If reliable review data is sparse or unavailable (common for small rural/district colleges), explicitly state what is unavailable instead of guessing.
4. Keep output crisp, well-structured, parent-clear, under 180 words.${rag}`

    let summary = ''
    let aiLive = false
    try {
      summary = await callAIChat(
        systemPrompt,
        [{ role: 'user', content: `Summarize public domain reviews, campus environment, faculty/placement feedback, and admission check for: ${collegeName}${location ? ` (${location})` : ''}` }],
        true
      )
      aiLive = Boolean(summary && summary.trim())
    } catch (aiErr) {
      console.warn('[Directory Reviews] Live AI fallback engaged:', aiErr.message)
    }

    if (!aiLive) {
      const parts = []
      parts.push(`**Verified Institutional Record (${aisheRecord?.aishe_code || 'Registered Check'})**`)
      if (aisheRecord) {
        parts.push(`- **Location & Type:** ${aisheRecord.district ? `${aisheRecord.district}, ` : ''}${aisheRecord.state} (${aisheRecord.kindLabel} · ${aisheRecord.localityTier})`)
      } else if (location) {
        parts.push(`- **Location:** ${location}`)
      }
      if (curatedRecord) {
        const fees = curatedRecord.financials?.approx_annual_fee || curatedRecord.fees
        const pkg = curatedRecord.placements?.avg_package
        const verdict = curatedRecord.vibe_and_culture?.reddit_verdict
        const caution = curatedRecord.placements?.reality_check
        if (fees) parts.push(`- **Fees (Curated Reference):** ${fees}`)
        if (pkg) parts.push(`- **Placements (Curated Reference):** ${pkg}`)
        if (verdict) parts.push(`- **Student Community Pattern:** ${verdict}`)
        if (caution) parts.push(`- **Key Caution:** ${caution}`)
      } else {
        parts.push('- **Public Student Review Consensus:** Detailed verified fee, placement, and campus review disclosures are not yet indexed for this AISHE college in Skope. Check direct public student discussions below before deciding.')
      }
      const qEnc = encodeURIComponent(`${collegeName} ${location}`.trim())
      parts.push(`\n**Verify Directly:**`)
      parts.push(`- [Search Reddit Discussions](https://www.reddit.com/search/?q=${qEnc})`)
      parts.push(`- [Search Shiksha Reviews](https://www.shiksha.com/search/?q=${qEnc})`)
      parts.push(`- [Search Collegedunia](https://collegedunia.com/search?q=${qEnc})`)
      parts.push(`- [Check NIRF Portal](https://www.nirfindia.org/)`)
      summary = parts.join('\n')
    }

    res.json({ success: true, summary, source: aiLive ? 'live_ai_search' : 'verified_directory_fallback' })
  } catch (err) {
    next(err)
  }
})

// =============================================
// USER AUTH ROUTES (MongoDB + JWT)
// =============================================

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many requests. Please wait 15 minutes and try again.' }
})

// POST /api/auth/guest — Issue short-lived JWT for Guest Mode sessions
app.post('/api/auth/guest', authLimiter, requireAiAvailable, async (req, res, next) => {
  try {
    const { randomUUID } = await import('crypto')
    const uid = `guest_${randomUUID()}`
    const guestUser = {
      uid,
      email: 'guest@anuraggg.tech',
      displayName: 'Guest Student',
      isAnonymous: true
    }
    const token = signUserToken(guestUser, { expiresIn: '2h' })
    res.cookie(USER_COOKIE_NAME, token, getUserCookieOptions(2 * 60 * 60 * 1000))
    res.json({ success: true, token, user: guestUser })
  } catch (err) { next(err) }
})

// POST /api/auth/logout — Clear HttpOnly session cookie
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(USER_COOKIE_NAME, { path: '/' })
  res.json({ success: true })
})

// POST /api/auth/signup — Create new account
app.post('/api/auth/signup', authLimiter, requireNotPanicMode, async (req, res, next) => {
  try {
    if (req.runtimeSettings?.userSignupsEnabled === false) {
      return res.status(403).json({ error: 'New signups are temporarily paused.' })
    }
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database unavailable. Please try again.' })
    }

    const { email, password, name } = req.body
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' })
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' })

    const normalEmail = email.toLowerCase().trim()

    // Check for existing account
    const existing = await User.findOne({ email: normalEmail })
    if (existing) return res.status(409).json({ error: 'An account with this email already exists. Please log in.' })

    // Generate a unique userId (standard secure UUID format)
    const { randomUUID } = await import('crypto')
    const uid = randomUUID()

    // Create user — passwordHash pre-save hook hashes it
    const user = new User({
      userId: uid,
      email: normalEmail,
      displayName: (name || '').trim(),
      passwordHash: password,   // pre-save hook bcrypts this
      provider: 'email',
      signupDate: new Date(),
      lastActive: new Date()
    })
    await user.save()

    const token = signUserToken({ uid, email: normalEmail, displayName: user.displayName })
    res.cookie(USER_COOKIE_NAME, token, getUserCookieOptions())

    console.log(`[Auth] New user signed up: ${normalEmail}`)
    res.status(201).json({
      success: true,
      token,
      user: { uid, email: normalEmail, displayName: user.displayName }
    })
  } catch (err) { next(err) }
})

// POST /api/auth/login — Login existing account
app.post('/api/auth/login', authLimiter, async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database unavailable. Please try again.' })
    }

    const { email, password } = req.body
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' })

    const normalEmail = email.toLowerCase().trim()
    const user = await User.findOne({ email: normalEmail })

    if (!user) return res.status(401).json({ error: 'No account found with this email. Please sign up.' })
    if (user.status === 'banned') return res.status(403).json({ error: 'This account has been suspended.' })
    if (!user.passwordHash) return res.status(401).json({ error: 'This account does not have a password set. Please contact support.' })

    const valid = await user.comparePassword(password)
    if (!valid) return res.status(401).json({ error: 'Incorrect password. Please try again.' })

    // Transparently upgrade legacy bcrypt password hashes to Argon2id on login
    if (typeof user.needsPasswordRehash === 'function' && user.needsPasswordRehash()) {
      user.passwordHash = password
    }
    user.lastActive = new Date()
    await user.save()

    const token = signUserToken({ uid: user.userId, email: normalEmail, displayName: user.displayName })
    res.cookie(USER_COOKIE_NAME, token, getUserCookieOptions())

    console.log(`[Auth] User logged in: ${normalEmail}`)
    res.json({
      success: true,
      token,
      user: { uid: user.userId, email: normalEmail, displayName: user.displayName }
    })
  } catch (err) { next(err) }
})

// GET /api/auth/me — Verify token and return current user
app.get('/api/auth/me', authenticateUser, async (req, res, next) => {
  try {
    const user = await User.findOne({ userId: req.user.uid }).select('-passwordHash')
    if (!user) return res.status(404).json({ error: 'User not found.' })
    res.json({ success: true, user })
  } catch (err) { next(err) }
})

// POST /api/auth/forgot-password — Generate token and send reset email
app.post('/api/auth/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const { email } = req.body
    if (!email) return res.status(400).json({ error: 'Email is required.' })
    const normalEmail = email.toLowerCase().trim()

    // Always return success to prevent email enumeration
    const user = await User.findOne({ email: normalEmail })
    if (!user) {
      return res.json({ success: true, message: 'If an account exists, a reset link has been sent.' })
    }

    // Delete any existing tokens for this user
    await PasswordResetToken.deleteMany({ userId: user.userId })

    // Create new token — expires in 1 hour
    const rawToken = PasswordResetToken.generateToken()
    await PasswordResetToken.create({
      userId: user.userId,
      email: normalEmail,
      token: rawToken,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)  // 1 hour
    })

    // Build reset URL dynamically from request headers prioritizing active visiting host
    const protocol = req.headers['x-forwarded-proto'] || req.protocol
    const host = req.headers['x-forwarded-host'] || req.headers.host
    const dynamicAppUrl = `${protocol}://${host}`
    const appUrl = dynamicAppUrl || process.env.APP_URL
    const resetUrl = `${appUrl}/reset-password?token=${rawToken}`

    // Send email
    await sendPasswordResetEmail({
      to: normalEmail,
      resetUrl,
      displayName: user.displayName || ''
    })

    console.log(`[Auth] Password reset email sent to: ${normalEmail}`)
    res.json({ success: true, message: 'A password reset link has been sent to your email.' })
  } catch (err) {
    console.error('[Auth] Forgot password error:', err.message)
    next(err)
  }
})

// POST /api/auth/reset-password/:token — Validate token and set new password
app.post('/api/auth/reset-password/:token', authLimiter, async (req, res, next) => {
  try {
    const { token } = req.params
    const { password } = req.body

    if (!token) return res.status(400).json({ error: 'Reset token is required.' })
    if (!password || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' })

    // Find and validate token
    const resetRecord = await PasswordResetToken.findOne({ token })
    if (!resetRecord) return res.status(400).json({ error: 'This reset link is invalid or has already been used.' })
    if (resetRecord.expiresAt < new Date()) {
      await PasswordResetToken.deleteOne({ token })
      return res.status(400).json({ error: 'This reset link has expired. Please request a new one.' })
    }

    // Find user and update password
    const user = await User.findOne({ userId: resetRecord.userId })
    if (!user) return res.status(400).json({ error: 'User not found.' })

    // The pre-save hook in User model will bcrypt this
    user.passwordHash = password
    await user.save()

    // Delete the used token
    await PasswordResetToken.deleteOne({ token })

    console.log(`[Auth] Password reset successful for: ${resetRecord.email}`)
    res.json({ success: true, message: 'Password updated successfully. You can now log in.' })
  } catch (err) { next(err) }
})

// GET /api/auth/verify-reset-token/:token — Check if a reset token is valid (for UI)
app.get('/api/auth/verify-reset-token/:token', async (req, res, next) => {
  try {
    const { token } = req.params
    const record = await PasswordResetToken.findOne({ token })
    if (!record || record.expiresAt < new Date()) {
      return res.json({ valid: false })
    }
    res.json({ valid: true, email: record.email })
  } catch (err) { next(err) }
})

// =============================================
// ADMIN API ROUTES
// =============================================

// Rate limiter for admin auth endpoint
const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many login attempts. Please wait.' }
})

// POST /api/admin/login
app.post('/api/admin/login', adminAuthLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' })

    const admin = await Admin.findOne({ email: email.toLowerCase() })
    if (!admin || !admin.isActive) return res.status(401).json({ error: 'Invalid credentials' })

    const valid = await admin.comparePassword(password)
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' })

    if (typeof admin.needsPasswordRehash === 'function' && admin.needsPasswordRehash()) {
      admin.password = password
    }
    admin.lastLogin = new Date()
    await admin.save()

    const token = signAdminToken({ email: admin.email, role: admin.role, displayName: admin.displayName })
    res.cookie(ADMIN_COOKIE_NAME, token, getAdminCookieOptions())
    res.json({ success: true, token, admin: { email: admin.email, role: admin.role, displayName: admin.displayName } })
  } catch (err) { next(err) }
})

// POST /api/admin/logout
app.post('/api/admin/logout', (req, res) => {
  res.clearCookie(ADMIN_COOKIE_NAME, { path: '/' })
  res.json({ success: true })
})

// Escape user-supplied search terms before constructing MongoDB RegExp queries
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// GET /api/admin/verify — Cryptographically verify admin JWT before loading Admin UI
app.get('/api/admin/verify', authenticateAdmin, (req, res) => {
  res.json({ valid: true, admin: req.admin })
})

// POST /api/admin/change-password
app.post('/api/admin/change-password', authenticateAdmin, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password required' })
    }

    const admin = await Admin.findOne({ email: req.admin.email })
    if (!admin) return res.status(404).json({ error: 'Admin not found' })

    const valid = await admin.comparePassword(currentPassword)
    if (!valid) return res.status(400).json({ error: 'Incorrect current password' })

    admin.password = newPassword // pre-save hook will hash it
    await admin.save()

    await logAudit({
      req,
      action: 'CHANGE_PASSWORD',
      resource: 'admin',
      resourceId: admin._id,
      details: { email: admin.email }
    })

    res.json({ success: true, message: 'Password changed successfully' })
  } catch (err) { next(err) }
})

// GET /api/admin/overview
app.get('/api/admin/overview', authenticateAdmin, requireRole('analytics'), async (req, res, next) => {
  try {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000)
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000)

    const [totalUsers, activeToday, activeWeek, totalReports, recentUsers, recentReports, recentFeedback, settings] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ lastActive: { $gte: today } }),
      User.countDocuments({ lastActive: { $gte: weekAgo } }),
      Report.countDocuments(),
      User.find().sort({ signupDate: -1 }).limit(10).select('displayName email stream city signupDate'),
      Report.find().sort({ createdAt: -1 }).limit(10).select('email createdAt'),
      Feedback.find({ status: 'new' }).sort({ createdAt: -1 }).limit(5).select('userName type message createdAt priority'),
      SystemSettings.findOne({ key: 'global' })
    ])

    // Signup trend (last 30 days)
    const signupTrend = await User.aggregate([
      { $match: { signupDate: { $gte: thirtyDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$signupDate' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ])

    // Stream distribution
    const streamDist = await User.aggregate([
      { $group: { _id: '$stream', count: { $sum: 1 } } }
    ])

    res.json({
      metrics: {
        totalUsers,
        activeToday,
        activeWeek,
        totalReports,
        reportsThisWeek: await Report.countDocuments({ createdAt: { $gte: weekAgo } }),
        panicMode: settings?.panicMode || false
      },
      signupTrend,
      streamDistribution: streamDist,
      recentActivity: {
        users: recentUsers,
        reports: recentReports,
        feedback: recentFeedback
      }
    })
  } catch (err) { next(err) }
})

// GET /api/admin/users
app.get('/api/admin/users', authenticateAdmin, requireRole('analytics'), async (req, res, next) => {
  try {
    const { stream, status, search, page = 1, limit = 50 } = req.query
    const query = {}
    if (stream && stream !== 'all') query.stream = stream
    if (status && status !== 'all') query.status = status
    if (search) {
      const re = new RegExp(escapeRegex(search), 'i')
      query.$or = [{ displayName: re }, { email: re }, { city: re }]
    }
    const skip = (Number(page) - 1) * Number(limit)
    const [users, total] = await Promise.all([
      User.find(query).sort({ signupDate: -1 }).skip(skip).limit(Number(limit)),
      User.countDocuments(query)
    ])
    res.json({ success: true, users, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) { next(err) }
})

// GET /api/admin/users/:id
app.get('/api/admin/users/:id', authenticateAdmin, requireRole('analytics'), async (req, res, next) => {
  try {
    const user = await User.findOne({ userId: req.params.id })
    if (!user) return res.status(404).json({ error: 'User not found' })
    const report = await Report.findOne({ userId: req.params.id }).select('createdAt updatedAt')
    res.json({ success: true, user, hasReport: !!report, reportDate: report?.createdAt })
  } catch (err) { next(err) }
})

// POST /api/admin/users/:id/ban
app.post('/api/admin/users/:id/ban', authenticateAdmin, requireRole('founder'), async (req, res, next) => {
  try {
    const user = await User.findOne({ userId: req.params.id })
    if (!user) return res.status(404).json({ error: 'User not found' })
    const before = { status: user.status }
    user.status = user.status === 'banned' ? 'active' : 'banned'
    await user.save()
    await logAudit({ req, action: user.status === 'banned' ? 'BAN_USER' : 'UNBAN_USER', resource: 'user', resourceId: req.params.id, before, after: { status: user.status } })
    res.json({ success: true, user })
  } catch (err) { next(err) }
})

// DELETE /api/admin/users/:id
app.delete('/api/admin/users/:id', authenticateAdmin, requireRole('founder'), async (req, res, next) => {
  try {
    const user = await User.findOneAndDelete({ userId: req.params.id })
    if (!user) return res.status(404).json({ error: 'User not found' })
    await Report.deleteOne({ userId: req.params.id })
    await logAudit({ req, action: 'DELETE_USER', resource: 'user', resourceId: req.params.id, before: { email: user.email }, after: null })
    res.json({ success: true, message: 'User and associated report deleted' })
  } catch (err) { next(err) }
})

// GET /api/admin/reports
app.get('/api/admin/reports', authenticateAdmin, requireRole('analytics'), async (req, res, next) => {
  try {
    const { search, page = 1, limit = 50 } = req.query
    const query = {}
    if (search) {
      const re = new RegExp(escapeRegex(search), 'i')
      query.$or = [{ email: re }, { userId: re }]
    }
    const skip = (Number(page) - 1) * Number(limit)
    const [reports, total] = await Promise.all([
      Report.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).select('userId email createdAt updatedAt'),
      Report.countDocuments(query)
    ])
    res.json({ success: true, reports, total })
  } catch (err) { next(err) }
})

// GET /api/admin/reports/:id
app.get('/api/admin/reports/:id', authenticateAdmin, requireRole('analytics'), async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.id)
    if (!report) return res.status(404).json({ error: 'Report not found' })
    res.json({ success: true, report })
  } catch (err) { next(err) }
})

// PUT /api/admin/reports/:id
app.put('/api/admin/reports/:id', authenticateAdmin, requireRole('founder'), async (req, res, next) => {
  try {
    const old = await Report.findById(req.params.id)
    if (!old) return res.status(404).json({ error: 'Report not found' })
    const updated = await Report.findByIdAndUpdate(req.params.id, { reportData: req.body.reportData, updatedAt: new Date() }, { new: true })
    await logAudit({ req, action: 'EDIT_REPORT', resource: 'report', resourceId: req.params.id, before: { keys: Object.keys(old.reportData || {}) }, after: { keys: Object.keys(req.body.reportData || {}) } })
    res.json({ success: true, report: updated })
  } catch (err) { next(err) }
})

// DELETE /api/admin/reports/:id
app.delete('/api/admin/reports/:id', authenticateAdmin, requireRole('founder'), async (req, res, next) => {
  try {
    const report = await Report.findByIdAndDelete(req.params.id)
    if (!report) return res.status(404).json({ error: 'Report not found' })
    await logAudit({ req, action: 'DELETE_REPORT', resource: 'report', resourceId: req.params.id, before: { email: report.email }, after: null })
    res.json({ success: true, message: 'Report deleted' })
  } catch (err) { next(err) }
})

// POST /api/admin/upgrade-reports — Upgrade legacy saved PathReports in MongoDB to the 15-section schema
app.post('/api/admin/upgrade-reports', authenticateAdmin, requireRole('founder'), async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database unavailable.' })
    }
    const batchLimit = Math.min(8, Math.max(1, Number(req.body?.limit) || 5))
    const legacyFilter = {
      $or: [
        { 'reportData.financial_analysis': { $exists: false } },
        { 'reportData.education_roadmap': { $exists: false } },
        { 'reportData.final_recommendations': { $exists: false } }
      ]
    }
    const totalRemainingBefore = await Report.countDocuments(legacyFilter)
    const batch = await Report.find(legacyFilter).sort({ updatedAt: -1 }).limit(batchLimit)

    let upgradedCount = 0
    const errors = []

    for (const doc of batch) {
      try {
        const upgradeSysPrompt = `You are upgrading an existing Skope PathReport into the complete 15-section research schema without fabricating placement counts or student reviews. Keep all existing keys and enrich with student_profile, modernized courses, dual college scores (college_quality_score, student_compatibility_score), financial_analysis, education_roadmap, final_recommendations, and methodology_and_limitations. Return ONLY valid JSON.`
        const responseText = await callAI(upgradeSysPrompt, JSON.stringify(doc.reportData), true)
        const upgraded = parseAIResponseJSON(responseText)
        if (upgraded.colleges && upgraded.profile_metrics) {
          upgraded.colleges = validateColleges(upgraded.colleges, upgraded.profile_metrics)
        }
        doc.reportData = upgraded
        doc.updatedAt = new Date()
        await doc.save()
        upgradedCount++
      } catch (e) {
        errors.push({ id: doc._id, email: doc.email, error: e.message })
      }
    }

    const remainingLegacy = Math.max(0, totalRemainingBefore - upgradedCount)
    await logAudit({
      req,
      action: 'BATCH_UPGRADE_REPORTS',
      resource: 'report',
      after: { attempted: batch.length, upgradedCount, remainingLegacy }
    })

    res.json({
      success: true,
      attempted: batch.length,
      upgradedCount,
      remainingLegacy,
      errors
    })
  } catch (err) {
    next(err)
  }
})

// GET /api/admin/colleges
app.get('/api/admin/colleges', authenticateAdmin, requireRole('content'), async (req, res, next) => {
  try {
    const { state, type, status, search, page = 1, limit = 100 } = req.query
    const query = {}
    if (state && state !== 'all') query.state = new RegExp(escapeRegex(state), 'i')
    if (type && type !== 'all') query.type = type
    if (status && status !== 'all') query.status = status
    if (search) query.name = new RegExp(escapeRegex(search), 'i')
    const skip = (Number(page) - 1) * Number(limit)
    const [colleges, total] = await Promise.all([
      College.find(query).sort({ name: 1 }).skip(skip).limit(Number(limit)),
      College.countDocuments(query)
    ])
    res.json({ success: true, colleges, total })
  } catch (err) { next(err) }
})

const ALLOWED_COLLEGE_FIELDS = [
  'name', 'state', 'city', 'type', 'websiteUrl', 'courses', 'cutoffRank',
  'avgPlacementPct', 'avgSalaryLPA', 'reviewScore', 'keyStrengths',
  'hiddenGemNote', 'status', 'whyRecommended'
]
function pickCollegeFields(body = {}) {
  const clean = {}
  for (const field of ALLOWED_COLLEGE_FIELDS) {
    if (body[field] !== undefined) clean[field] = body[field]
  }
  return clean
}

// POST /api/admin/colleges
app.post('/api/admin/colleges', authenticateAdmin, requireRole('content'), async (req, res, next) => {
  try {
    const college = await College.create(pickCollegeFields(req.body))
    await logAudit({ req, action: 'CREATE_COLLEGE', resource: 'college', resourceId: college._id, after: { name: college.name } })
    res.status(201).json({ success: true, college })
  } catch (err) { next(err) }
})

// PUT /api/admin/colleges/:id
app.put('/api/admin/colleges/:id', authenticateAdmin, requireRole('content'), async (req, res, next) => {
  try {
    const old = await College.findById(req.params.id)
    if (!old) return res.status(404).json({ error: 'College not found' })
    const updated = await College.findByIdAndUpdate(req.params.id, pickCollegeFields(req.body), { new: true, runValidators: true })
    await logAudit({ req, action: 'EDIT_COLLEGE', resource: 'college', resourceId: req.params.id, before: { name: old.name, status: old.status }, after: { name: updated.name, status: updated.status } })
    res.json({ success: true, college: updated })
  } catch (err) { next(err) }
})

// DELETE /api/admin/colleges/:id
app.delete('/api/admin/colleges/:id', authenticateAdmin, requireRole('founder'), async (req, res, next) => {
  try {
    const college = await College.findByIdAndDelete(req.params.id)
    if (!college) return res.status(404).json({ error: 'College not found' })
    await logAudit({ req, action: 'DELETE_COLLEGE', resource: 'college', resourceId: req.params.id, before: { name: college.name }, after: null })
    res.json({ success: true, message: 'College deleted' })
  } catch (err) { next(err) }
})

// GET /api/admin/analytics
app.get('/api/admin/analytics', authenticateAdmin, requireRole('analytics'), async (req, res, next) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const [streamDist, cityDist, dailySignups, totalUsers, totalReports, feedbackByType] = await Promise.all([
      User.aggregate([{ $group: { _id: '$stream', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      User.aggregate([{ $group: { _id: '$city', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 10 }]),
      User.aggregate([
        { $match: { signupDate: { $gte: thirtyDaysAgo } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$signupDate' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      User.countDocuments(),
      Report.countDocuments(),
      Feedback.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }])
    ])
    const conversionRate = totalUsers > 0 ? Math.round((totalReports / totalUsers) * 100) : 0
    res.json({ streamDistribution: streamDist, topCities: cityDist, dailySignups, totalUsers, totalReports, conversionRate, feedbackByType })
  } catch (err) { next(err) }
})

// GET /api/admin/feedback
app.get('/api/admin/feedback', authenticateAdmin, requireRole('support'), async (req, res, next) => {
  try {
    const { status, type, priority, page = 1, limit = 50 } = req.query
    const query = {}
    if (status && status !== 'all') query.status = status
    if (type && type !== 'all') query.type = type
    if (priority && priority !== 'all') query.priority = priority
    const skip = (Number(page) - 1) * Number(limit)
    const [feedback, total] = await Promise.all([
      Feedback.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Feedback.countDocuments(query)
    ])
    res.json({ success: true, feedback, total })
  } catch (err) { next(err) }
})

// PUT /api/admin/feedback/:id
app.put('/api/admin/feedback/:id', authenticateAdmin, requireRole('support'), async (req, res, next) => {
  try {
    const { status, priority, internalNotes } = req.body
    const old = await Feedback.findById(req.params.id)
    if (!old) return res.status(404).json({ error: 'Feedback not found' })
    const updates = {}
    if (status) { updates.status = status; if (status === 'resolved') updates.resolvedAt = new Date() }
    if (priority) updates.priority = priority
    if (internalNotes !== undefined) updates.internalNotes = internalNotes
    const updated = await Feedback.findByIdAndUpdate(req.params.id, updates, { new: true })
    await logAudit({ req, action: 'UPDATE_FEEDBACK', resource: 'feedback', resourceId: req.params.id, before: { status: old.status, priority: old.priority }, after: { status: updated.status, priority: updated.priority } })
    res.json({ success: true, feedback: updated })
  } catch (err) { next(err) }
})

// GET /api/admin/settings
app.get('/api/admin/settings', authenticateAdmin, requireRole('founder'), async (req, res, next) => {
  try {
    const settings = await SystemSettings.findOne({ key: 'global' })
    if (!settings) return res.status(404).json({ error: 'Settings not found' })
    const safe = settings.toObject()
    if (safe.geminiApiKey) safe.geminiApiKey = '••••••••' + safe.geminiApiKey.slice(-4)
    if (safe.openRouterApiKey) safe.openRouterApiKey = '••••••••' + safe.openRouterApiKey.slice(-4)
    res.json({ success: true, settings: safe })
  } catch (err) { next(err) }
})

// PUT /api/admin/settings
app.put('/api/admin/settings', authenticateAdmin, requireRole('founder'), async (req, res, next) => {
  try {
    const old = await SystemSettings.findOne({ key: 'global' })
    const allowed = ['aiRateLimitPerTenMin', 'panicMode', 'ragSearchEnabled', 'pdfDownloadEnabled', 'collegeRecommendationsEnabled', 'aiConversationEnabled', 'userSignupsEnabled', 'maxConversationExchanges', 'moderationKeywords', 'adminEmail', 'ipWhitelist']
    const updates = {}
    for (const k of allowed) { if (req.body[k] !== undefined) updates[k] = req.body[k] }
    const updated = await SystemSettings.findOneAndUpdate({ key: 'global' }, updates, { new: true })
    if (updated) {
      settingsCache = { data: { ...DEFAULT_RUNTIME_SETTINGS, ...updated.toObject() }, fetchedAt: Date.now() }
    }
    await logAudit({ req, action: 'UPDATE_SETTINGS', resource: 'settings', before: old ? Object.fromEntries(allowed.map(k => [k, old[k]])) : {}, after: updates })
    res.json({ success: true, settings: updated })
  } catch (err) { next(err) }
})

// GET /api/admin/audit-log
app.get('/api/admin/audit-log', authenticateAdmin, requireRole('founder'), async (req, res, next) => {
  try {
    const { adminEmail, action, resource, page = 1, limit = 100 } = req.query
    const query = {}
    if (adminEmail) query.adminEmail = new RegExp(adminEmail, 'i')
    if (action) query.action = new RegExp(action, 'i')
    if (resource && resource !== 'all') query.resource = resource
    const skip = (Number(page) - 1) * Number(limit)
    const [logs, total] = await Promise.all([
      AuditLog.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      AuditLog.countDocuments(query)
    ])
    res.json({ success: true, logs, total })
  } catch (err) { next(err) }
})

// POST /api/feedback (Public — student feedback submission)
app.post('/api/feedback', async (req, res, next) => {
  try {
    const { userName, email, userId, type, message } = req.body
    if (!message || message.trim().length < 5) return res.status(400).json({ error: 'Message is too short' })
    const fb = await Feedback.create({ userName: userName || 'Anonymous', email: email || '', userId: userId || null, type: type || 'general', message: message.trim() })
    res.status(201).json({ success: true, id: fb._id })
  } catch (err) { next(err) }
})

// POST /api/admin/sync-user — Called after student login to sync user record
app.post('/api/admin/sync-user', authenticateUser, async (req, res, next) => {
  try {
    const { uid, email, displayName, provider } = req.body
    if (!uid || !email) return res.status(400).json({ error: 'uid and email required' })
    if (req.user.uid !== uid) {
      return res.status(403).json({ error: 'Forbidden: cannot modify another user record' })
    }
    await User.findOneAndUpdate(
      { userId: uid },
      { userId: uid, email, displayName: displayName || '', provider: provider || 'email', lastActive: new Date() },
      { upsert: true, new: true }
    )
    res.json({ success: true })
  } catch (err) { next(err) }
})

// =============================================
// SERVE REACT BUILD (Production)
// =============================================
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Serve static assets with long-term caching headers
app.use(express.static(path.join(__dirname, 'dist'), {
  maxAge: '1y',
  immutable: true,
  setHeaders: (res, filepath) => {
    // Only cache files in assets/ or specific static files forever
    const isAsset = filepath.includes('/assets/') || filepath.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$/)
    if (isAsset) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    } else {
      // Root HTML files, favicons, manifests should revalidate
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate')
    }
  }
}))

app.get('*', (req, res) => {
  // Browser should always validate the HTML
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate')
  // Optional: Uncomment to let Cloudflare cache the HTML at the edge for 1 hour
  // res.setHeader('CDN-Cache-Control', 'public, max-age=3600')
  res.sendFile(path.join(__dirname, 'dist', 'index.html'))
})

// Centralized Express Error Handling Middleware
app.use((err, req, res, next) => {
  if (err.name === 'ZodError' || err instanceof z.ZodError) {
    const issues = err.errors || err.issues || []
    return res.status(400).json({
      error: 'Invalid request payload format',
      details: issues.map(e => ({ field: e.path.join('.'), message: e.message }))
    })
  }
  
  if (err.status === 400 || err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON payload' })
  }
  
  if (err.name === 'MongooseError' || err.message?.includes('buffering timed out') || err.name === 'MongooseServerSelectionError') {
    return res.status(503).json({
      error: 'Database Connection Error: The database query timed out. Please check if your current IP is whitelisted on your MongoDB Atlas cluster.'
    })
  }

  console.error('[Error Handler] Unhandled error:', err)
  res.status(500).json({ error: 'An unexpected internal server error occurred.' })
})

// =============================================
// SERVER STARTUP + SOCKET.IO + CHANGE STREAMS
// =============================================
import { createServer } from 'http'
import { Server as SocketIO } from 'socket.io'

if (process.env.NODE_ENV !== 'test') {
  const httpServer = createServer(app)

  // Socket.IO — only accept connections from admin dashboard
  const io = new SocketIO(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
    path: '/socket.io'
  })

  io.on('connection', async (socket) => {
    const token = socket.handshake.auth?.token
    // Only allow valid admin tokens to receive real-time events
    try {
      if (!token) throw new Error('No token')
      const jwt = await import('jsonwebtoken')
      jwt.default.verify(token, getAdminSecret())
      console.log('[WS] Admin connected:', socket.id)
      socket.join('admins')
    } catch {
      socket.disconnect(true)
    }
  })

  // ── CHANGE STREAMS (real-time admin events) ──
  // Only start if MongoDB is connected (replica set required)
  mongoose.connection.once('open', () => {
    try {
      // Watch new user signups
      const userStream = User.watch([{ $match: { operationType: 'insert' } }], { fullDocument: 'updateLookup' })
      userStream.on('change', (change) => {
        const doc = change.fullDocument
        io.to('admins').emit('new-signup', {
          email: doc?.email,
          displayName: doc?.displayName,
          stream: doc?.stream,
          city: doc?.city,
          timestamp: new Date().toISOString()
        })
        console.log('[ChangeStream] New signup:', doc?.email)
      })
      userStream.on('error', () => {}) // silently ignore if not replica set

      // Watch new reports generated
      const reportStream = Report.watch([{ $match: { operationType: { $in: ['insert', 'update'] } } }], { fullDocument: 'updateLookup' })
      reportStream.on('change', (change) => {
        const doc = change.fullDocument
        io.to('admins').emit('new-report', {
          email: doc?.email,
          userId: doc?.userId,
          timestamp: new Date().toISOString()
        })
        console.log('[ChangeStream] Report saved:', doc?.email)
      })
      reportStream.on('error', () => {})

      // Watch feedback submissions
      const feedbackStream = Feedback.watch([{ $match: { operationType: 'insert' } }], { fullDocument: 'updateLookup' })
      feedbackStream.on('change', (change) => {
        const doc = change.fullDocument
        io.to('admins').emit('new-feedback', {
          type: doc?.type,
          priority: doc?.priority,
          userName: doc?.userName,
          timestamp: new Date().toISOString()
        })
      })
      feedbackStream.on('error', () => {})

      console.log('[ChangeStream] Real-time event streams active')
    } catch (err) {
      // Change streams require a replica set — Atlas free tier supports this
      console.log('[ChangeStream] Note:', err.message)
    }
  })

  httpServer.listen(PORT, () => {
    console.log(`Skope server running on port ${PORT}`)
  })

  // Graceful shutdown for Render/container restarts
  const shutdown = (signal) => {
    console.log(`[Shutdown] Received ${signal}, closing server gracefully...`)
    io.close(() => {
      httpServer.close(async () => {
        try {
          if (mongoose.connection.readyState !== 0) await mongoose.connection.close()
        } catch {}
        process.exit(0)
      })
    })
    setTimeout(() => process.exit(1), 10000).unref()
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('unhandledRejection', (reason) => {
    console.error('[UnhandledRejection]', reason)
  })
}

export default app
