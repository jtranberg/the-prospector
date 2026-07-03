// Returns the platform tagline shown in the application footer.
// Each workspace type has its own identity while sharing the same platform.

export function getWorkspaceDescription(workspaceType) {
  switch ((workspaceType || "").toUpperCase()) {
    case "PLAYER":
      return "Digital Career Preservation Platform";

    case "FAMILY":
      return "Family Career Preservation Hub";

    case "MEDIA":
      return "Athlete Documentation Platform";

    case "TEAM":
      return "Team Hockey Intelligence Platform";

    case "FAN":
      return "Player Discovery & Career Tracking";

    case "ADMIN":
    case "SCOUT":
    default:
      return "Global Hockey Intelligence Platform";
  }
}