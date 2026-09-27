/* eslint-disable no-undef */
const mongoose = require('mongoose')

async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured')
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.MONGODB_DATABASE || 'prospector_baseball',
    serverSelectionTimeoutMS: 10000,
  })

  console.log(
    `Connected to MongoDB database: ${
      process.env.MONGODB_DATABASE || 'prospector_baseball'
    }`,
  )
}

mongoose.connection.on('error', (error) => {
  console.error('MongoDB connection error:', error.message)
})

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected')
})

module.exports = connectDatabase