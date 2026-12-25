import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import argon2 from 'argon2'

const ARGON2_OPTS = {
  type: argon2.argon2id,
  memoryCost: 19456, // OWASP recommended minimum 19 MiB (fast on Render free tier)
  timeCost: 2,
  parallelism: 1
}

const UserSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  displayName: {
    type: String,
    default: ''
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true
  },
  passwordHash: {
    type: String,
    default: null  // null for future OAuth or guest users
  },
  stream: {
    type: String,
    default: ''
  },
  city: {
    type: String,
    default: ''
  },
  state: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['active', 'banned'],
    default: 'active',
    index: true
  },
  signupDate: {
    type: Date,
    default: Date.now,
    index: true
  },
  lastActive: {
    type: Date,
    default: Date.now
  },
  reportsGenerated: {
    type: Number,
    default: 0
  },
  pdfDownloaded: {
    type: Boolean,
    default: false
  },
  conversationCount: {
    type: Number,
    default: 0
  },
  provider: {
    type: String,
    default: 'email'
  }
}, { timestamps: true })

// Hash password using Argon2id before saving
UserSchema.pre('save', async function () {
  if (!this.isModified('passwordHash') || !this.passwordHash) return
  if (this.passwordHash.startsWith('$argon2id$') || this.passwordHash.startsWith('$2')) return
  this.passwordHash = await argon2.hash(this.passwordHash, ARGON2_OPTS)
})

// Compare plain password against Argon2id or legacy bcrypt hash
UserSchema.methods.comparePassword = async function (plainPassword) {
  if (!this.passwordHash || !plainPassword) return false
  if (this.passwordHash.startsWith('$argon2')) {
    return argon2.verify(this.passwordHash, plainPassword)
  }
  if (this.passwordHash.startsWith('$2')) {
    return bcrypt.compare(plainPassword, this.passwordHash)
  }
  return false
}

UserSchema.methods.needsPasswordRehash = function () {
  return Boolean(this.passwordHash && !this.passwordHash.startsWith('$argon2id$'))
}

export default mongoose.model('User', UserSchema)
