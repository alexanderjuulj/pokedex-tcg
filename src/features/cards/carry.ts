import type { Card } from "@/hooks/queries";
import { CARRY_HOURS } from "./constants";

// The card added just before a new one, if that was within the last few
// hours: cards logged in one sitting start with what it says (where it came
// from, its language).
export function justAdded(newest: Card | undefined): Card | null {
  if (!newest?.created_at) return null;
  const age = Date.now() - Date.parse(newest.created_at);
  return age > CARRY_HOURS * 3_600_000 ? null : newest;
}
