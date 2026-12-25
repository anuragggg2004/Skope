import mongoose from 'mongoose'

const ReportSchema = new mongoose.Schema({
  userId: { 
    type: String, 
    required: true, 
    unique: true, 
    index: true 
  },
  email: { 
    type: String, 
    required: true 
  },
  reportData: { 
    type: mongoose.Schema.Types.Mixed, 
    required: true 
  },
  createdAt: { 
    type: Date, 
    default: Date.now 
  },
  updatedAt: { 
    type: Date, 
    default: Date.now 
  }
})

// Auto-update updatedAt field on save (Mongoose 9 async hook)
ReportSchema.pre('save', async function () {
  this.updatedAt = Date.now()
})

ReportSchema.index({ createdAt: -1 })

export default mongoose.model('Report', ReportSchema)
