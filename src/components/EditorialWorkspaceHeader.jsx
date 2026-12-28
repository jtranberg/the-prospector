import "./EditorialWorkspace.css";

const workspaces = {
  DATABASE: {
    label: "Player research",
    photo: "/rink/arena.webp",
    position: "center",
    description: "Explore the global player archive. Search, compare statistics and open individual player profiles.",
  },
  SCOUT: {
    label: "Scouting desk",
    photo: "/rink/scout.webp",
    position: "center",
    description: "Research prospects, compare players and prepare your next evaluation.",
  },
  PLAYER: {
    label: "Player portfolio",
    photo: "/rink/player.webp",
    position: "50% 30%",
    description: "Claim your profile, build your career timeline and preserve your milestones.",
  },
  FAMILY: {
    label: "Family archive",
    photo: "/rink/family.webp",
    position: "left center",
    description: "Preserve your athlete’s journey, follow milestones and celebrate their career.",
  },
  FAN: {
    label: "Fan collection",
    photo: "/rink/fans.webp",
    position: "left center",
    description: "Discover players, follow careers and save the cards and stories you love.",
  },
  MEDIA: {
    label: "Media newsroom",
    photo: "/rink/media.webp",
    position: "right center",
    description: "Research the players you cover and preserve career moments through verified media.",
  },
  TEAM: {
    label: "Team operations",
    photo: "/rink/arena.webp",
    position: "center",
    description: "Evaluate talent, build watch lists and follow long-term player development.",
  },
};

export default function EditorialWorkspaceHeader({ role, workspaceName, title, kicker }) {
  const workspace = workspaces[role] || workspaces.SCOUT;
  return (
    <header className="editorial-masthead">
      <div className="editorial-masthead-copy">
        <p className="editorial-kicker">{kicker || workspace.label}</p>
        <h1>{title || workspaceName}</h1>
        <p className="editorial-intro">{workspace.description}</p>
      </div>
      <div className="editorial-masthead-photo">
        <img src={workspace.photo} alt="" style={{ objectPosition: workspace.position }} />
      </div>
    </header>
  );
}
