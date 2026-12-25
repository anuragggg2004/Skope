import jwt from 'jsonwebtoken'

export const USER_COOKIE_NAME = 'skope_session'

export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: JWT_SECRET environment variable is not set in production!')
    }
    return 'skope-jwt-secret-change-in-prod'
  }
  return secret
}

export function getUserCookieOptions(maxAgeMs = 7 * 24 * 60 * 60 * 1000) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs
  }
}

// Sign a user token (called after successful login/signup/guest)
export function signUserToken(payload, options = { expiresIn: '7d' }) {
  return jwt.sign(payload, getJwtSecret(), options)
}

// Express middleware — verifies Bearer token OR HttpOnly cookie
export async function authenticateUser(req, res, next) {
  try {
    const authHeader = req.headers.authorization
    let token = null
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim()
    } else if (req.cookies?.[USER_COOKIE_NAME]) {
      token = req.cookies[USER_COOKIE_NAME]
    }

    if (!token) {
      return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' })
    }

    const decoded = jwt.verify(token, getJwtSecret())
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      ...decoded
    }

    next()
  } catch (error) {
    console.error('[Auth] Token verification failed:', error.message)
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' })
  }
}
