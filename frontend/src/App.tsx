import { useEffect, useState } from 'react'

interface HealthResponse {
  status: string
  service: string
  version: string
}

// Module 1 placeholder page: verifies the backend connection.
// The real dashboard arrives in a later module.
export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/health')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(setHealth)
      .catch((e: Error) => setError(e.message))
  }, [])

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
      <h1>🔆 GRIDWISE AI</h1>
      <p>Cloud-Aware Predictive Distribution Grid Intelligence</p>
      <p>
        <em>
          All data in this project is SIMULATED — not real measurements.
        </em>
      </p>
      {error && <p style={{ color: 'crimson' }}>Backend error: {error}</p>}
      {health && (
        <p style={{ color: 'green' }}>
          Backend OK — {health.service} v{health.version} (status:{' '}
          {health.status})
        </p>
      )}
      {!health && !error && <p>Checking backend…</p>}
    </div>
  )
}
