import DashboardPage from "../DashboardPage";
import PlayerDashboardPage from "./PlayerDashboardPage";
import FamilyDashboardPage from "./FamilyDashboardPage";
import MediaDashboardPage from "./MediaDashboardPage";
import TeamDashboardPage from "./TeamDashboardPage";
import FanDashboardPage from "./FanDashboardPage";

import { useAuth } from "../../hooks/useAuth";

export default function RoleDashboardRouter({ prospects }) {
  const { user } = useAuth();

  const workspaceType = (
    user?.workspaceType ||
    user?.role ||
    "SCOUT"
  ).toUpperCase();

  const dashboardIdentity = String(
    user?._id ||
    user?.id ||
    user?.email ||
    "anonymous",
  )
    .trim()
    .toLowerCase();

  if (workspaceType === "PLAYER") {
    return (
      <PlayerDashboardPage
        key={`player:${dashboardIdentity}`}
      />
    );
  }

  if (workspaceType === "FAMILY") {
    return (
      <FamilyDashboardPage
        key={`family:${dashboardIdentity}`}
      />
    );
  }

  if (workspaceType === "MEDIA") {
    return (
      <MediaDashboardPage
        key={`media:${dashboardIdentity}`}
      />
    );
  }

  if (workspaceType === "TEAM") {
    return (
      <TeamDashboardPage
        key={`team:${dashboardIdentity}`}
      />
    );
  }

  if (workspaceType === "FAN") {
    return (
      <FanDashboardPage
        key={`fan:${dashboardIdentity}`}
      />
    );
  }

  return (
    <DashboardPage
      key={`scout:${dashboardIdentity}`}
      prospects={prospects}
    />
  );
}