import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import argon2 from 'argon2'

const ARGON2_OPTS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1
}

const AdminSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    index: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['founder', 'analytics', 'support', 'content'],
    default: 'support'
  },
  displayName: {
    type: String,
    default: ''
  },
  lastLogin: {
    type: Date,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true })

// Hash password using Argon2id before save
AdminSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) return
  if (this.password.startsWith('$argon2id$') || this.password.startsWith('$2')) return
  this.password = await argon2.hash(this.password, ARGON2_OPTS)
})

// Compare password against Argon2id or legacy bcrypt hash
AdminSchema.methods.comparePassword = async function (plaintext) {
  if (!this.password || !plaintext) return false
  if (this.password.startsWith('$argon2')) {
    return argon2.verify(this.password, plaintext)
  }
  if (this.password.startsWith('$2')) {
    return bcrypt.compare(plaintext, this.password)
  }
  return false
}

AdminSchema.methods.needsPasswordRehash = function () {
  return Boolean(this.password && !this.password.startsWith('$argon2id$'))
}

export default mongoose.model('Admin', AdminSchema)
