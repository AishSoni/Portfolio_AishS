export interface PublishedEntry {
  id: string;
  title: string;
  /** Complete, pre-rendered markup from the trusted published-content build. */
  html: string;
}

export function getPublishedContent(): readonly PublishedEntry[] {
  // Spec 03 connects the published Velite/MDX source here.
  return [];
}
