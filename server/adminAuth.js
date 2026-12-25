import jwt from 'jsonwebtoken'
import AuditLog from '../models/AuditLog.js'

export const ADMIN_COOKIE_NAME = 'skope_admin_session'

export const getAdminSecret = () => {
  const secret = process.env.ADMIN_JWT_SECRET
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: ADMIN_JWT_SECRET environment variable is not set in production!')
    }
    return 'skope-admin-secret-change-in-prod'
  }
  return secret
}

export function getAdminCookieOptions(maxAgeMs = 60 * 60 * 1000) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs
  }
}

// Role hierarchy (higher = more access)
const ROLE_LEVELS = {
  founder: 4,
  analytics: 3,
  support: 2,
  content: 1
}

/**
 * Authenticate admin JWT from Bearer header OR HttpOnly cookie.
 */
export function authenticateAdmin(req, res, next) {
  const authHeader = req.headers['authorization']
  let token = null
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim()
  } else if (req.cookies?.[ADMIN_COOKIE_NAME]) {
    token = req.cookies[ADMIN_COOKIE_NAME]
  }

  if (!token) {
    return res.status(401).json({ error: 'Admin authentication required' })
  }

  try {
    const decoded = jwt.verify(token, getAdminSecret())
    req.admin = decoded
    next()
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Admin session expired. Please log in again.' })
    }
    return res.status(401).json({ error: 'Invalid admin token' })
  }
}

/**
 * Require a minimum role level.
 */
export function requireRole(minRole) {
  return (req, res, next) => {
    const adminRole = req.admin?.role
    if (!adminRole || ROLE_LEVELS[adminRole] === undefined) {
      return res.status(403).json({ error: 'Unauthorized: insufficient role' })
    }
    if (ROLE_LEVELS[adminRole] < ROLE_LEVELS[minRole]) {
      return res.status(403).json({
        error: `Unauthorized: requires ${minRole} access or higher`
      })
    }
    next()
  }
}

/**
 * Sign a new admin JWT token (1 hour expiry)
 */
export function signAdminToken(payload) {
  return jwt.sign(payload, getAdminSecret(), { expiresIn: '1h' })
}

/**
 * Log an audit event to AuditLog collection.
 */
export async function logAudit({ req, action, resource, resourceId = null, before = null, after = null, details = {} }) {
  try {
    const ipAddress =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      'unknown'
    await AuditLog.create({
      adminEmail: req.admin?.email || 'unknown',
      adminRole: req.admin?.role || 'unknown',
      action,
      resource,
      resourceId: resourceId ? String(resourceId) : null,
      before,
      after,
      details,
      ipAddress
    })
  } catch (err) {
    console.error('[AuditLog] Failed to write log entry:', err.message)
  }
}
