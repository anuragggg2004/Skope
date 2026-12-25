import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'
import app from '../server.js'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import argon2 from 'argon2'
import User from '../models/User.js'
import { signUserToken } from '../server/jwtAuth.js'

// Mock database connection on mongoose
vi.spyOn(mongoose, 'connect').mockResolvedValue(null)

// Mock global fetch for AI integrations and dynamic certificates
const mockFetch = vi.fn().mockImplementation(() => {
  return Promise.resolve({
    ok: true,
    status: 200,
    headers: {
      get: (header) => {
        if (header.toLowerCase() === 'cache-control') return 'max-age=3600'
        return null
      }
    },
    json: async () => ({
      candidates: [{ content: { parts: [{ text: '{"questions": ["q1", "q2"], "question": "What stream?"}' }] } }],
      // Mock for certificate endpoints
      'kid-1': '-----BEGIN CERTIFICATE-----\nMII...\n-----END CERTIFICATE-----'
    }),
    text: async () => '{"questions": ["q1", "q2"], "question": "What stream?"}'
  })
})
global.fetch = mockFetch

const testAuthHeader = () => {
  const token = signUserToken({ uid: 'test-uid', email: 'student@anuraggg.tech', displayName: 'Test Student' })
  return `Bearer ${token}`
}

describe('Skope Server Audit & Hardening Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.NODE_ENV = 'test'
  })

  describe('CORS Hardening Policy', () => {
    it('should allow requests from a configured safe origin', async () => {
      const response = await request(app)
        .post('/api/conversation-start')
        .set('Origin', 'http://localhost:5173')
        .set('Authorization', testAuthHeader())

      expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    })

    it('should reject requests from an unauthorized malicious origin', async () => {
      const response = await request(app)
        .post('/api/conversation-start')
        .set('Origin', 'http://attacker.com')

      expect(response.headers['access-control-allow-origin']).toBeUndefined()
    })
  })

  describe('Zod Request Payload Validation', () => {
    it('should return 400 Bad Request when /api/adaptive-questions is missing required properties', async () => {
      const response = await request(app)
        .post('/api/adaptive-questions')
        .set('Authorization', testAuthHeader())
        .send({ answers: { q1: 'PCM' } }) // missing q2 and q3

      expect(response.status).toBe(400)
      expect(response.body.error).toBe('Invalid request payload format')
      expect(response.body.details).toBeDefined()
    })

    it('should return 400 Bad Request when /api/next-question payload is empty', async () => {
      const response = await request(app)
        .post('/api/next-question')
        .set('Authorization', testAuthHeader())
        .send({}) // empty payload

      expect(response.status).toBe(400)
      expect(response.body.error).toBe('Invalid request payload format')
    })
  })

  describe('Security Headers', () => {
    it('should verify that Helmet security headers are present', async () => {
      const response = await request(app)
        .post('/api/conversation-start')
        .set('Authorization', testAuthHeader())

      expect(response.headers['x-dns-prefetch-control']).toBe('off')
      expect(response.headers['x-frame-options']).toBe('SAMEORIGIN')
      expect(response.headers['x-content-type-options']).toBe('nosniff')
    })
  })

  describe('JWT Authentication Guardrails', () => {
    it('should deny access to /api/save-report if Authorization header is missing', async () => {
      const response = await request(app)
        .post('/api/save-report')
        .send({
          userId: 'test-uid',
          email: 'student@anuraggg.tech',
          reportData: {}
        })

      expect(response.status).toBe(401)
      expect(response.body.error).toContain('Unauthorized')
    })

    it('should deny access to /api/get-report/:userId if Authorization header is missing', async () => {
      const response = await request(app)
        .get('/api/get-report/test-uid')

      expect(response.status).toBe(401)
      expect(response.body.error).toContain('Unauthorized')
    })

    it('should reject access to /api/get-report/:userId if authorization scheme is not Bearer', async () => {
      const response = await request(app)
        .get('/api/get-report/test-uid')
        .set('Authorization', 'Basic dGVzdC10b2tlbg==')

      expect(response.status).toBe(401)
      expect(response.body.error).toContain('Unauthorized')
    })

    it('should deny unauthenticated access to AI endpoints', async () => {
      const endpoints = [
        ['/api/conversation-start', {}],
        ['/api/adaptive-questions', { answers: { q1: 'a', q2: 'b', q3: 'c' } }],
        ['/api/next-question', { answers: { q1: 'a' } }],
        ['/api/generate-report', { phase1: { q1: 'a', q2: 'b', q3: 'c' } }],
        ['/api/chat', { message: 'hello', pathreport: {} }],
        ['/api/what-if', { scenario: 'switch stream', pathreport: {} }]
      ]

      for (const [route, body] of endpoints) {
        const res = await request(app).post(route).send(body)
        expect(res.status).toBe(401)
      }
    })

    it('should issue a guest JWT via /api/auth/guest and authorize AI calls', async () => {
      const guestRes = await request(app).post('/api/auth/guest')
      expect(guestRes.status).toBe(200)
      expect(guestRes.body.success).toBe(true)
      expect(guestRes.body.token).toBeTruthy()
      expect(guestRes.body.user?.isAnonymous).toBe(true)

      const aiRes = await request(app)
        .post('/api/conversation-start')
        .set('Authorization', `Bearer ${guestRes.body.token}`)

      expect(aiRes.status).toBe(200)
      expect(aiRes.body.question).toBeTruthy()
    })
  })

  describe('RAG Retrieval & Payload Limits', () => {
    it('should inject nested college data from knowledge_base.json into /api/chat', async () => {
      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', testAuthHeader())
        .send({
          message: 'Tell me about Delhi Technological University fees and placements',
          pathreport: { profile_summary: 'PCM student' },
          history: []
        })

      expect(res.status).toBe(200)
      expect(mockFetch).toHaveBeenCalled()
      const aiPayload = JSON.parse(mockFetch.mock.calls[0][1].body)
      const systemText = aiPayload.system_instruction.parts[0].text
      expect(systemText).toContain('Delhi Technological University (DTU)')
      expect(systemText).toContain('₹2,29,000')
      expect(systemText).toContain('₹15 LPA')
    })

    it('should accept PathReport payloads larger than 50kb', async () => {
      const largeSummary = 'x'.repeat(70000)
      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', testAuthHeader())
        .send({
          message: 'Compare options',
          pathreport: { profile_summary: largeSummary },
          history: []
        })

      expect(res.status).toBe(200)
    })
  })

  describe('Admin & URL Route Hardening', () => {
    it('should reject unauthenticated requests to /api/admin/verify', async () => {
      const res = await request(app).get('/api/admin/verify')
      expect(res.status).toBe(401)
    })

    it('should reject forged admin tokens at /api/admin/verify', async () => {
      const res = await request(app)
        .get('/api/admin/verify')
        .set('Authorization', 'Bearer forged-admin-token')
      expect(res.status).toBe(401)
    })

    it('should block cross-user tampering on /api/admin/sync-user', async () => {
      const res = await request(app)
        .post('/api/admin/sync-user')
        .set('Authorization', testAuthHeader('student-123'))
        .send({
          uid: 'victim-999',
          email: 'victim@example.com',
          displayName: 'Tampered'
        })
      expect(res.status).toBe(403)
    })

    it('should reject unauthenticated requests to /api/upgrade-report', async () => {
      const res = await request(app)
        .post('/api/upgrade-report')
        .send({ pathreport: { profile_summary: 'Legacy PCM profile' } })
      expect(res.status).toBe(401)
    })

    it('should reject unauthenticated requests to /api/admin/upgrade-reports', async () => {
      const res = await request(app).post('/api/admin/upgrade-reports').send({ limit: 5 })
      expect(res.status).toBe(401)
    })
  })

  describe('All-India AISHE & Course Directory', () => {
    it('should return national AISHE and course counts from /api/directory/meta', async () => {
      const res = await request(app).get('/api/directory/meta')
      expect(res.status).toBe(200)
      expect(res.body.success).toBe(true)
      expect(res.body.totalInstitutions).toBeGreaterThan(70000)
      expect(res.body.totalCurated).toBeGreaterThan(200)
      expect(res.body.totalCourses).toBeGreaterThan(15)
    })

    it('should search district/rural AISHE institutions via /api/directory/colleges', async () => {
      const res = await request(app).get('/api/directory/colleges?q=Nicobars&limit=5')
      expect(res.status).toBe(200)
      expect(res.body.success).toBe(true)
      expect(res.body.total).toBeGreaterThan(0)
      expect(res.body.colleges[0].aishe_code).toBeTruthy()
    })

    it('should filter Indian UG/integrated courses via /api/directory/courses', async () => {
      const res = await request(app).get('/api/directory/courses?q=VLSI')
      expect(res.status).toBe(200)
      expect(res.body.success).toBe(true)
      expect(res.body.total).toBeGreaterThan(0)
      expect(res.body.courses[0].name).toContain('VLSI')
    })

    it('should inject AISHE rural/district & Indian course context into /api/chat', async () => {
      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', testAuthHeader())
        .send({
          message: 'Tell me about Mahatma Gandhi Govt. College North Andaman reviews and B.Tech VLSI',
          pathreport: { profile_summary: 'PCM student' },
          history: []
        })
      expect(res.status).toBe(200)
      const aiPayload = JSON.parse(mockFetch.mock.calls[0][1].body)
      const systemText = aiPayload.system_instruction.parts[0].text
      expect(systemText).toContain('C-6547')
      expect(systemText).toContain('VLSI')
      expect(aiPayload.tools).toEqual([{ googleSearch: {} }])
    })

    it('should filter REJECT decisions in /api/generate-report adversarial audit pass', async () => {
      const draftReport = {
        profile_metrics: { boardPercentage: 82, jeePercentile: 85, estimatedBudget: 400000 },
        colleges: [
          { name: 'Verified Good Fit College', location: 'Pune, Maharashtra', type: 'Private' },
          { name: 'Unverified Overpriced College', location: 'Delhi', type: 'Private' }
        ],
        recommended_courses: [
          { course_name: 'B.Tech CSE', duration: '4 years' },
          { course_name: 'Trending AI Certificate Bootcamp', duration: '6 weeks' }
        ]
      }
      const auditResult = {
        college_reviews: [
          { name: 'Verified Good Fit College', decision: 'APPROVE', issues_found: [] },
          { name: 'Unverified Overpriced College', decision: 'REJECT', issues_found: ['Total cost exceeds budget without aid'] }
        ],
        course_reviews: [
          { course_name: 'B.Tech CSE', decision: 'APPROVE', issues_found: [] },
          { course_name: 'Trending AI Certificate Bootcamp', decision: 'REJECT', issues_found: ['Certificate confused with degree'] }
        ],
        audit_summary: 'Filtered 1 unaffordable college and 1 buzzword certificate.'
      }

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(draftReport) }] } }] })
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(auditResult) }] } }] })
        })

      const res = await request(app)
        .post('/api/generate-report')
        .set('Authorization', testAuthHeader())
        .send({
          phase1: { q1: 'PCM', q2: 'Coding', q3: 'Software', q4: '82%', q5: 'JEE 85%' },
          phase2: { q1: 'Prefer Pune under 4L/yr' }
        })

      expect(res.status).toBe(200)
      expect(res.body.colleges).toHaveLength(1)
      expect(res.body.colleges[0].name).toBe('Verified Good Fit College')
      expect(res.body.recommended_courses).toHaveLength(1)
      expect(res.body.recommended_courses[0].course_name).toBe('B.Tech CSE')
      expect(res.body.adversarial_audit.rejected_colleges).toBe(1)
      expect(res.body.adversarial_audit.rejected_courses).toBe(1)
      expect(res.body.methodology_and_limitations.unsuitable_options).toHaveLength(2)
    })

    it('should strip thought parts and leaked draft preambles from AI chat replies', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [
                { thought: true, text: 'Internal reasoning: check rules and draft.' },
                { text: 'Draft 1: rough\nFinal Final Version: **CSJMU Kanpur** fits under your ₹1.2L total budget.' }
              ]
            }
          }]
        })
      })

      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', testAuthHeader())
        .send({
          message: 'Which college fits under 1.2L?',
          pathreport: { profile_summary: 'Kanpur PCMB student' },
          history: []
        })

      expect(res.status).toBe(200)
      expect(res.body.reply).toBe('**CSJMU Kanpur** fits under your ₹1.2L total budget.')
    })
  })

  describe('Production-Readiness Hardening (Stage 1-3)', () => {
    it('should expose /health and /ready with X-Request-Id and p95 latency', async () => {
      const health = await request(app).get('/health')
      expect(health.status).toBe(200)
      expect(health.body.status).toBe('ok')
      expect(health.headers['x-request-id']).toBeTruthy()

      const ready = await request(app).get('/ready')
      expect(ready.status).toBe(200)
      expect(ready.body.ragLoaded).toBe(true)
      expect(typeof ready.body.apiLatencyP95Ms).toBe('number')
    })

    it('should block untrusted wildcard *.onrender.com and *.ngrok-free.dev origins', async () => {
      const evilRender = await request(app)
        .get('/api/directory/meta')
        .set('Origin', 'https://attacker.onrender.com')
      expect(evilRender.status).toBe(500)

      const evilNgrok = await request(app)
        .get('/api/directory/meta')
        .set('Origin', 'https://evil.ngrok-free.dev')
      expect(evilNgrok.status).toBe(500)
    })

    it('should set HttpOnly cookie on guest login and accept cookie auth', async () => {
      const guestRes = await request(app).post('/api/auth/guest')
      expect(guestRes.status).toBe(200)
      const setCookie = guestRes.headers['set-cookie'] || []
      expect(setCookie.some((c) => c.includes('skope_session=') && c.includes('HttpOnly'))).toBe(true)

      const cookiePair = setCookie[0].split(';')[0]
      const aiRes = await request(app)
        .post('/api/conversation-start')
        .set('Cookie', cookiePair)
      expect(aiRes.status).toBe(200)
    })

    it('should verify both Argon2id hashes and legacy bcrypt hashes with rehash flag', async () => {
      const argonHash = await argon2.hash('StrongPass123!', { type: argon2.argon2id })
      const argonUser = new User({ userId: 'u-argon', email: 'a@example.com', passwordHash: argonHash })
      expect(await argonUser.comparePassword('StrongPass123!')).toBe(true)
      expect(await argonUser.comparePassword('WrongPass!')).toBe(false)
      expect(argonUser.needsPasswordRehash()).toBe(false)

      const bcryptHash = await bcrypt.hash('LegacyPass123!', 10)
      const legacyUser = new User({ userId: 'u-legacy', email: 'b@example.com', passwordHash: bcryptHash })
      expect(await legacyUser.comparePassword('LegacyPass123!')).toBe(true)
      expect(legacyUser.needsPasswordRehash()).toBe(true)
    })

    it('should cache repeated /api/directory/colleges queries', async () => {
      const first = await request(app).get('/api/directory/colleges?state=Delhi&q=Technological&limit=5')
      expect(first.status).toBe(200)
      expect(first.headers['x-cache']).toBe('MISS')

      const second = await request(app).get('/api/directory/colleges?state=Delhi&q=Technological&limit=5')
      expect(second.status).toBe(200)
      expect(second.headers['x-cache']).toBe('HIT')
    })
  })
})
