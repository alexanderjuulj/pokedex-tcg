import type React from "react";
import { SlidersHorizontal } from "lucide-react";
import Button from "../Button/Button";
import styles from "./FilterButton.module.scss";

type FilterButtonProps = {
  // The filter on, if one is: a dot on the button says so.
  active: string | null;
  onClick: () => void;
};

// Opens a page's filter drawer.
const FilterButton: React.FC<FilterButtonProps> = ({ active, onClick }) => (
  <Button
    variant="secondary"
    onClick={onClick}
    aria-label={active ? `Filter, now ${active}` : "Filter"}
  >
    <SlidersHorizontal size={20} strokeWidth={2} aria-hidden />
    Filter
    {active && <span className={styles.dot} aria-hidden />}
  </Button>
);

export default FilterButton;
