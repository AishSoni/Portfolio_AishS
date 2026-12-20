import { useId, type ReactNode } from "react";
import { useModal } from "./useModal";

export default function SiteMenu({ className, placement = "center", title, hideTitle, description, onDismiss, children }: {
  className: string;
  placement?: "center" | "right";
  title: string;
  hideTitle?: boolean;
  description?: string;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const dialog = useModal();
  const titleId = useId();
  const descriptionId = useId();

  return (
    <dialog ref={dialog} className={`portfolio-menu ${className}`} data-placement={placement}
      aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}>
      <h2 id={titleId} className={hideTitle ? "portfolio-visually-hidden" : undefined}>{title}</h2>
      {description && <p id={descriptionId} className="portfolio-menu-description">{description}</p>}
      {children}
    </dialog>
  );
}
