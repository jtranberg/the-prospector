import { NavLink } from "react-router-dom";
import "./EditorialWorkspace.css";
import "../styles/EditorialAccount.css";

const sections = [
  ["/admin/claims", "Player claims"],
  ["/admin/media-certifications", "Media certification"],
  ["/admin/subscriptions", "Subscriptions"],
  ["/admin/trials", "Trial activity"],
];

export default function EditorialAdminNav() {
  return (
    <nav className="editorial-admin-nav" aria-label="Administration">
      {sections.map(([to, label]) => (
        <NavLink key={to} to={to} end>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
