import { APP_NAME } from '@my-wedding-invitation/shared'
import express from 'express'
import type { HealthResponse } from '@my-wedding-invitation/shared'

const app = express()

app.get('/api/health', (_req, res) => {
    const healthResponse: HealthResponse = {
        status: 'ok',
        appName: APP_NAME
    }
    res.json(healthResponse)
})

const PORT = process.env.PORT || 3000
app.listen(PORT, (error) => {
    if (error) {
        console.error('Failed to start the API: ', error)
        process.exitCode = 1
        return
    }

    console.log(`Server is running on port ${PORT}`)
})