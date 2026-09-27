/* eslint-disable no-undef */
const express = require('express')
const cors = require('cors')
const dotenv = require('dotenv')
const mongoose = require('mongoose')
const connectDatabase = require('./config/database')
const BaseballPlayer = require('./models/BaseballPlayer')
const crypto = require('crypto')
const path = require('path')

dotenv.config({
  path: path.join(__dirname, '.env'),
})

console.log(
  'Admin key loaded:',
  Boolean(process.env.ADMIN_API_KEY),
  'Length:',
  process.env.ADMIN_API_KEY?.length,
)

const app = express()
const PORT = process.env.PORT || 5070

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  }),
)

app.use(express.json())

function requireAdmin(req, res, next) {
  const suppliedKey = req.get('x-admin-key')
  const configuredKey = process.env.ADMIN_API_KEY

  if (!configuredKey) {
    return res.status(503).json({
      success: false,
      error: 'Admin access is not configured',
    })
  }

  if (!suppliedKey) {
    return res.status(401).json({
      success: false,
      error: 'Admin key required',
    })
  }

  const suppliedBuffer = Buffer.from(suppliedKey)
  const configuredBuffer = Buffer.from(configuredKey)

  const valid =
    suppliedBuffer.length === configuredBuffer.length &&
    crypto.timingSafeEqual(suppliedBuffer, configuredBuffer)

  if (!valid) {
    return res.status(403).json({
      success: false,
      error: 'Admin access denied',
    })
  }

  next()
}

app.get('/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1

  res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    service: 'baseball-prospector-api',
    status: databaseConnected ? 'healthy' : 'database-disconnected',
    database: {
      connected: databaseConnected,
      name:
        mongoose.connection.name ||
        process.env.MONGODB_DATABASE ||
        'prospector_baseball',
    },
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  })
})



app.get('/api/baseball/prospects', async (req, res) => {
  try {
    const query = req.query.q?.trim() || ''

    if (!query) {
      return res.status(200).json({
        success: true,
        source: 'mongo',
        query,
        count: 0,
        prospects: [],
      })
    }

    const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const searchPattern = new RegExp(safeQuery, 'i')

   const prospects = await BaseballPlayer.find({
  visibility: 'public',

  $or: [
    { displayName: searchPattern },
    { primaryPosition: searchPattern },
    { 'currentTeam.name': searchPattern },
    { 'currentTeam.league': searchPattern },
    { 'hometown.city': searchPattern },
    { 'hometown.country': searchPattern },
  ],
})
  .limit(25)
  .lean()

    res.status(200).json({
      success: true,
      source: 'mongo',
      query,
      count: prospects.length,
      prospects,
    })
  } catch (error) {
    console.error('Baseball search error:', error)

    res.status(500).json({
      success: false,
      error: 'Unable to search baseball players',
    })
  }
})

app.post('/api/baseball/prospects', async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      primaryPosition,
      secondaryPositions,
      bats,
      throws,
      jerseyNumber,
      currentTeam,
      hometown,
      imageUrl,
    } = req.body

    if (!firstName?.trim() || !lastName?.trim() || !primaryPosition?.trim()) {
      return res.status(400).json({
        success: false,
        error: 'First name, last name and primary position are required',
      })
    }

    const player = await BaseballPlayer.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      displayName: `${firstName.trim()} ${lastName.trim()}`,
      primaryPosition: primaryPosition.trim(),
      secondaryPositions: secondaryPositions || [],
      bats: bats || 'Unknown',
      throws: throws || 'Unknown',
      jerseyNumber: jerseyNumber?.trim(),
      currentTeam,
      hometown,
      imageUrl: imageUrl?.trim(),

      // Enforced by the server for new submissions
      visibility: 'private',
      claimStatus: 'pending',
      source: 'parent-submitted',
    })

    res.status(201).json({
      success: true,
      prospect: player,
    })
  } catch (error) {
    console.error('Create baseball player error:', error)

    res.status(400).json({
      success: false,
      error: error.message,
    })
  }
})

app.patch('/api/baseball/prospects/:id/stats', async (req, res) => {
  try {
    const player = await BaseballPlayer.findById(req.params.id)

    if (!player) {
      return res.status(404).json({
        success: false,
        error: 'Baseball player not found',
      })
    }

    const allowedFields = [
      'season',
      'gamesPlayed',
      'atBats',
      'hits',
      'battingAverage',
      'homeRuns',
      'runsBattedIn',
    ]

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        player.currentSeasonStats[field] = req.body[field]
      }
    }

    await player.save()

    res.status(200).json({
      success: true,
      prospect: player,
    })
  } catch (error) {
    console.error('Update baseball statistics error:', error)

    res.status(400).json({
      success: false,
      error: error.message,
    })
  }
})

app.get(
  '/api/baseball/admin/pending',
  requireAdmin,
  async (req, res) => {
    try {
      const prospects = await BaseballPlayer.find({
        claimStatus: 'pending',
      })
        .sort({ createdAt: 1 })
        .lean()

      res.status(200).json({
        success: true,
        count: prospects.length,
        prospects,
      })
    } catch (error) {
      console.error('Pending-player lookup error:', error)

      res.status(500).json({
        success: false,
        error: 'Unable to load pending players',
      })
    }
  },
)

app.patch(
  '/api/baseball/admin/prospects/:id/approve',
  requireAdmin,
  async (req, res) => {
    try {
      const player = await BaseballPlayer.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            visibility: 'public',
            claimStatus: 'claimed',
          },
        },
        {
          new: true,
          runValidators: true,
        },
      )

      if (!player) {
        return res.status(404).json({
          success: false,
          error: 'Baseball player not found',
        })
      }

      res.status(200).json({
        success: true,
        message: `${player.displayName} approved`,
        prospect: player,
      })
    } catch (error) {
      console.error('Player approval error:', error)

      res.status(400).json({
        success: false,
        error: error.message,
      })
    }
  },
)

app.patch(
  '/api/baseball/admin/prospects/:id/reject',
  requireAdmin,
  async (req, res) => {
    try {
      const player = await BaseballPlayer.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            visibility: 'private',
            claimStatus: 'rejected',
          },
        },
        {
          new: true,
          runValidators: true,
        },
      )

      if (!player) {
        return res.status(404).json({
          success: false,
          error: 'Baseball player not found',
        })
      }

      res.status(200).json({
        success: true,
        message: `${player.displayName} rejected`,
        prospect: player,
      })
    } catch (error) {
      console.error('Player rejection error:', error)

      res.status(400).json({
        success: false,
        error: error.message,
      })
    }
  },
)

// ----------------404 handler----------------------------

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
  })
})

async function startServer() {
  try {
    await connectDatabase()

    app.listen(PORT, () => {
      console.log(`Baseball Prospector API running on port ${PORT}`)
    })
  } catch (error) {
    console.error('Baseball API failed to start:', error.message)
    process.exit(1)
  }
}

startServer()