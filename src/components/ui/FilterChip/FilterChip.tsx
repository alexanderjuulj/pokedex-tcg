import type React from "react";
import { X } from "lucide-react";
import styles from "./FilterChip.module.scss";

type FilterChipProps = {
  label: string;
  onClear: () => void;
};

// The filter on, under a page's search: tap to clear it.
const FilterChip: React.FC<FilterChipProps> = ({ label, onClear }) => (
  <button
    type="button"
    className={styles.chip}
    onClick={onClear}
    aria-label={`Clear the filter: ${label}`}
  >
    {label}
    <X size={16} strokeWidth={2} aria-hidden />
  </button>
);

export default FilterChip;
