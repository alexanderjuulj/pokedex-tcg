import type React from "react";
import { Drawer as BaseDrawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import styles from "./Drawer.module.scss";

type DrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  // Scrolls when taller than the screen. Unmounted while closed.
  children: React.ReactNode;
  // Stays at the bottom, below the scrolling content: a "Clear" button.
  footer?: React.ReactNode;
};

// A panel sliding in from the right, swiped or tapped away, like the
// Header's navigation: filters and other choices that would crowd a page.
const Drawer: React.FC<DrawerProps> = ({ open, onOpenChange, title, children, footer }) => (
  <BaseDrawer.Root open={open} onOpenChange={onOpenChange} swipeDirection="right">
    <BaseDrawer.Portal>
      <BaseDrawer.Backdrop className={styles.backdrop} />
      <BaseDrawer.Viewport className={styles.viewport}>
        <BaseDrawer.Popup className={styles.popup}>
          <div className={styles.header}>
            <BaseDrawer.Title className={styles.title}>{title}</BaseDrawer.Title>
            <BaseDrawer.Close className={styles.close} aria-label="Close">
              <X size={24} strokeWidth={1.75} />
            </BaseDrawer.Close>
          </div>
          <BaseDrawer.Content className={styles.body}>{children}</BaseDrawer.Content>
          {footer && <div className={styles.footer}>{footer}</div>}
        </BaseDrawer.Popup>
      </BaseDrawer.Viewport>
    </BaseDrawer.Portal>
  </BaseDrawer.Root>
);

export default Drawer;
