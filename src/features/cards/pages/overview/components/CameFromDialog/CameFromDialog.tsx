import type React from "react";
import { Dialog } from "@/components/ui";
import type { Card } from "@/hooks/queries";
import type { FormDialogProps } from "@/hooks/useFormDialog";
import CameFromForm from "../CameFromForm/CameFromForm";

export type CameFromDefaults = {
  // Which cards they are: "The 134 cards added on Fri 18 Dec".
  about?: string;
  // The cards shown that already say where they came from, left as they are.
  leftOut?: number;
};

// Says where the cards shown came from, all at once: the cards it's given
// are the ones that don't say yet.
const CameFromDialog: React.FC<FormDialogProps<Card[], CameFromDefaults>> = ({
  item,
  defaults,
  open,
  onOpenChange,
}) => (
  <Dialog open={open} onOpenChange={onOpenChange} title="Where they came from">
    {item && (
      <CameFromForm
        cards={item}
        about={defaults.about ?? ""}
        leftOut={defaults.leftOut ?? 0}
        onDone={() => onOpenChange(false)}
      />
    )}
  </Dialog>
);

export default CameFromDialog;
