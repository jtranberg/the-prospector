import { useState } from 'react'

function AdminPage({ apiUrl }) {
  const [adminKey, setAdminKey] = useState('')
  const [pendingPlayers, setPendingPlayers] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [isUnlocked, setIsUnlocked] = useState(false)

  async function loadPending(event) {
    event?.preventDefault()

    setIsLoading(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${apiUrl}/api/baseball/admin/pending`,
        {
          headers: {
            'x-admin-key': adminKey.trim(),
          },
        },
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to load submissions')
      }

      setPendingPlayers(data.prospects || [])
      setIsUnlocked(true)
    } catch (requestError) {
      setIsUnlocked(false)
      setError(requestError.message)
    } finally {
      setIsLoading(false)
    }
  }

  async function reviewPlayer(playerId, action) {
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${apiUrl}/api/baseball/admin/prospects/${playerId}/${action}`,
        {
          method: 'PATCH',
          headers: {
            'x-admin-key': adminKey.trim(),
          },
        },
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || `Unable to ${action} player`)
      }

      setPendingPlayers((current) =>
        current.filter((player) => player._id !== playerId),
      )

      setMessage(data.message)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <a href="/" className="admin-brand">
          <span className="brand-mark">USP</span>

          <span>
            <strong>Baseball Administration</strong>
            <small>Player review and approval</small>
          </span>
        </a>

        <a href="/" className="admin-back">
          Back to Baseball
        </a>
      </header>

      <section className="admin-shell">
        <div className="admin-intro">
          <p className="eyebrow">Protected Administration</p>
          <h1>Player approvals</h1>
          <p>
            Review new baseball-player submissions before making them
            searchable.
          </p>
        </div>

        {!isUnlocked && (
          <form className="admin-unlock" onSubmit={loadPending}>
            <label htmlFor="admin-key">Admin key</label>

            <div>
              <input
                id="admin-key"
                type="password"
                value={adminKey}
                onChange={(event) => setAdminKey(event.target.value)}
                placeholder="Enter your admin key"
                autoComplete="off"
                required
              />

              <button type="submit" disabled={isLoading}>
                {isLoading ? 'Checking…' : 'Open Approvals'}
              </button>
            </div>
          </form>
        )}

        {error && <p className="admin-error">{error}</p>}
        {message && <p className="admin-success">{message}</p>}

        {isUnlocked && (
          <>
            <div className="approval-summary">
              <div>
                <strong>{pendingPlayers.length}</strong>
                <span>Pending players</span>
              </div>

              <button type="button" onClick={loadPending}>
                Refresh
              </button>
            </div>

            {pendingPlayers.length === 0 ? (
              <div className="empty-approvals">
                <span>✓</span>
                <h2>Approval queue cleared</h2>
                <p>There are no pending baseball players.</p>
              </div>
            ) : (
              <div className="approval-list">
                {pendingPlayers.map((player) => (
                  <article className="approval-card" key={player._id}>
                    <div className="approval-avatar">
                      {player.imageUrl ? (
                        <img
                          src={player.imageUrl}
                          alt={`${player.displayName} profile`}
                        />
                      ) : (
                        <span>
                          {player.displayName
                            .split(' ')
                            .map((name) => name[0])
                            .join('')
                            .slice(0, 2)}
                        </span>
                      )}
                    </div>

                    <div className="approval-details">
                      <p className="approval-status">Pending review</p>
                      <h2>{player.displayName}</h2>

                      <dl>
                        <div>
                          <dt>Position</dt>
                          <dd>{player.primaryPosition}</dd>
                        </div>

                        <div>
                          <dt>Jersey</dt>
                          <dd>{player.jerseyNumber || 'Not provided'}</dd>
                        </div>

                        <div>
                          <dt>Team</dt>
                          <dd>
                            {player.currentTeam?.name || 'Not provided'}
                          </dd>
                        </div>

                        <div>
                          <dt>League</dt>
                          <dd>
                            {player.currentTeam?.league || 'Not provided'}
                          </dd>
                        </div>

                        <div>
                          <dt>Bats</dt>
                          <dd>{player.bats}</dd>
                        </div>

                        <div>
                          <dt>Throws</dt>
                          <dd>{player.throws}</dd>
                        </div>

                        <div>
                          <dt>Location</dt>
                          <dd>
                            {[
                              player.hometown?.city,
                              player.hometown?.provinceState,
                              player.hometown?.country,
                            ]
                              .filter(Boolean)
                              .join(', ') || 'Not provided'}
                          </dd>
                        </div>

                        <div>
                          <dt>Submitted</dt>
                          <dd>
                            {new Date(player.createdAt).toLocaleDateString()}
                          </dd>
                        </div>
                      </dl>

                      <div className="approval-actions">
                        <button
                          type="button"
                          className="approve-button"
                          onClick={() =>
                            reviewPlayer(player._id, 'approve')
                          }
                        >
                          Approve Player
                        </button>

                        <button
                          type="button"
                          className="reject-button"
                          onClick={() =>
                            reviewPlayer(player._id, 'reject')
                          }
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  )
}

export default AdminPage