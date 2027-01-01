import { User } from "lucide-react";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings";

// Above the homes of one agent: who it is, and how many homes they have here.
export default function AgentHeading({ name, count }) {
  return (
    <span className="omd-agent-heading">
      <User size={14} aria-hidden="true" />
      <strong>{name}</strong>
      <span className="omd-muted">
        {ON_MARKET_DEALS_TEXT.agentsHomes(count)}
      </span>
    </span>
  );
}
