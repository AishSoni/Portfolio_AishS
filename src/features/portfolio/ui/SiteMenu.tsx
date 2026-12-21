import { useId, type ReactNode } from "react";
import { useModal } from "./useModal";

export interface SiteMenuIds {
  titleId: string;
  descriptionId: string;
}

export default function SiteMenu({ className, placement = "center", title, hideTitle, description, content, onDismiss, children }: {
  className: string;
  placement?: "center" | "right";
  title: string;
  hideTitle?: boolean;
  description?: string;
  content?: (ids: SiteMenuIds) => ReactNode;
  onDismiss: () => void;
  children?: ReactNode;
}) {
  const dialog = useModal();
  const titleId = useId();
  const descriptionId = useId();

  return (
    <dialog ref={dialog} className={`portfolio-menu ${className}`} data-placement={placement}
      aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}>
      {content ? content({ titleId, descriptionId }) : <>
        <h2 id={titleId} className={hideTitle ? "portfolio-visually-hidden" : undefined}>{title}</h2>
        {description && <p id={descriptionId} className="portfolio-menu-description">{description}</p>}
        {children}
      </>}
    </dialog>
  );
}
