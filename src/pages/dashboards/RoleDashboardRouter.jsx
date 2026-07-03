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

  // 👇 TEMPORARY DEBUG
  console.log("USER:", user);
  console.log("workspaceType:", workspaceType);

  if (workspaceType === "PLAYER") return <PlayerDashboardPage />;
  if (workspaceType === "FAMILY") return <FamilyDashboardPage />;
  if (workspaceType === "MEDIA") return <MediaDashboardPage />;
  if (workspaceType === "TEAM") return <TeamDashboardPage />;
  if (workspaceType === "FAN") return <FanDashboardPage />;

  return <DashboardPage prospects={prospects} />;
}