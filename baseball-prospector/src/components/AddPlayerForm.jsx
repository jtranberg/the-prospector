import { useState } from 'react'

const initialForm = {
  firstName: '',
  lastName: '',
  primaryPosition: '',
  jerseyNumber: '',
  bats: 'Unknown',
  throws: 'Unknown',
  teamName: '',
  league: '',
  city: '',
  provinceState: '',
  country: 'Canada',
  imageUrl: '',
}

function AddPlayerForm({ apiUrl, onCreated, onCancel }) {
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const response = await fetch(
        `${apiUrl}/api/baseball/prospects`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            firstName: form.firstName,
            lastName: form.lastName,
            primaryPosition: form.primaryPosition,
            jerseyNumber: form.jerseyNumber,
            bats: form.bats,
            throws: form.throws,
            imageUrl: form.imageUrl,
            currentTeam: {
              name: form.teamName,
              league: form.league,
            },
            hometown: {
              city: form.city,
              provinceState: form.provinceState,
              country: form.country,
            },
          }),
        },
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to add player')
      }

      onCreated(data.prospect)
      setForm(initialForm)
    } catch (submissionError) {
      setError(submissionError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="add-player-panel" aria-labelledby="add-player-title">
      <div className="add-player-heading">
        <p className="eyebrow">Build Their Story</p>
        <h2 id="add-player-title">Add a baseball player</h2>
        <p>
          New player submissions remain private and pending until reviewed.
        </p>
      </div>

      <form className="add-player-form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            First name
            <input
              name="firstName"
              value={form.firstName}
              onChange={handleChange}
              required
            />
          </label>

          <label>
            Last name
            <input
              name="lastName"
              value={form.lastName}
              onChange={handleChange}
              required
            />
          </label>

          <label>
            Primary position
            <select
              name="primaryPosition"
              value={form.primaryPosition}
              onChange={handleChange}
              required
            >
              <option value="">Select position</option>
              <option>Pitcher</option>
              <option>Catcher</option>
              <option>First Base</option>
              <option>Second Base</option>
              <option>Third Base</option>
              <option>Shortstop</option>
              <option>Left Field</option>
              <option>Center Field</option>
              <option>Right Field</option>
              <option>Designated Hitter</option>
              <option>Utility</option>
            </select>
          </label>

          <label>
            Jersey number
            <input
              name="jerseyNumber"
              value={form.jerseyNumber}
              onChange={handleChange}
              inputMode="numeric"
            />
          </label>

          <label>
            Bats
            <select name="bats" value={form.bats} onChange={handleChange}>
              <option>Unknown</option>
              <option>Right</option>
              <option>Left</option>
              <option>Switch</option>
            </select>
          </label>

          <label>
            Throws
            <select name="throws" value={form.throws} onChange={handleChange}>
              <option>Unknown</option>
              <option>Right</option>
              <option>Left</option>
            </select>
          </label>

          <label>
            Team
            <input
              name="teamName"
              value={form.teamName}
              onChange={handleChange}
            />
          </label>

          <label>
            League
            <input
              name="league"
              value={form.league}
              onChange={handleChange}
            />
          </label>

          <label>
            City
            <input name="city" value={form.city} onChange={handleChange} />
          </label>

          <label>
            Province or state
            <input
              name="provinceState"
              value={form.provinceState}
              onChange={handleChange}
            />
          </label>

          <label>
            Country
            <input
              name="country"
              value={form.country}
              onChange={handleChange}
            />
          </label>

          <label>
            Approved image URL
            <input
              name="imageUrl"
              type="url"
              value={form.imageUrl}
              onChange={handleChange}
              placeholder="https://..."
            />
          </label>
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="form-actions">
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Adding Player…' : 'Submit Player'}
          </button>

          <button type="button" className="cancel-button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}

export default AddPlayerForm