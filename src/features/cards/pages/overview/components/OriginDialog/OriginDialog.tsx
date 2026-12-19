import type React from "react";
import { Dialog } from "@/components/ui";
import type { Origin } from "@/hooks/queries";
import type { FormDialogProps } from "@/hooks/useFormDialog";
import OriginForm from "../OriginForm/OriginForm";

// Renames an origin, or tells its story. Origins are made where cards say
// they came from (the card form, Where they came from).
const OriginDialog: React.FC<FormDialogProps<Origin>> = ({ item, open, onOpenChange }) => (
  <Dialog open={open} onOpenChange={onOpenChange} title="Edit origin">
    {item && <OriginForm origin={item} onDone={() => onOpenChange(false)} />}
  </Dialog>
);

export default OriginDialog;
