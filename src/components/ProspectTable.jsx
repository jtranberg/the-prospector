import { Link } from "react-router-dom";
import { getAthleteScore, isGoalie } from "../lib/goalieScoring";

function getSourceLabel(source) {
  if (source === "elite_prospects") return "External data";
  if (source === "player_submission") return "Player";
  return "CSV";
}

function ProspectTable({ prospects = [] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Player</th>
            <th>Nationality</th>
            <th>Pos</th>
            <th>Status</th>
            <th>Source</th>
            <th>Prospector Score</th>
            <th>Profile</th>
          </tr>
        </thead>

        <tbody>
          {prospects.map((player) => {
            const playerId = player.eliteId || player.id || player._id;
            const playerName = player.name || "Unknown Player";

            return (
              <tr key={playerId}>
                <td>
                  <strong>{playerName}</strong>
                  <small>
                    {player.dateOfBirth || "Birth date unavailable"}
                  </small>
                </td>

                <td>{player.nationality || "N/A"}</td>
                <td>{player.position || "N/A"}</td>

                <td>
                  <span className="status-pill">
                    {player.status || "Watch"}
                  </span>
                </td>

                <td>{getSourceLabel(player.source)}</td>

                <td>
                  <strong>{getAthleteScore(player) ?? "N/A"}{isGoalie(player) ? " (G)" : ""}</strong>
                </td>

                <td>
                  <Link
                    className="button-link secondary"
                    to={`/prospects/${encodeURIComponent(playerId)}`}
                    aria-label={`View ${playerName} profile`}
                  >
                    View Profile
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default ProspectTable;