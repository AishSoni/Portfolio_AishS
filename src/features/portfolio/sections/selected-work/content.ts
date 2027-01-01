export const projectIds = ["sabha-ai", "fabriik"] as const;
export const projectSlots = ["B", "A"] as const;
export const projectSlotNumber = { B: "01", A: "02" } as const;
export const workbenchProps = ["headphones", "visor", "mug"] as const;

export type ProjectId = (typeof projectIds)[number];
export type ProjectSlot = (typeof projectSlots)[number];
export type WorkbenchProp = (typeof workbenchProps)[number];

export interface ProjectPreview {
  id: ProjectId;
  title: string;
  preview: string;
  liveUrl?: string;
}

export interface SelectedWorkCopy {
  title: string;
  slots: Record<ProjectSlot, ProjectPreview>;
  dialogue: Record<WorkbenchProp, string>;
  confirmPrompt: string;
}

export interface ProjectEditorial {
  id: ProjectId;
  title: string;
  html: string;
  liveUrl?: string;
}

export function isProjectId(value: string): value is ProjectId {
  return projectIds.some((id) => id === value);
}

export function readSelectedWorkCopy(title: string, fields: Readonly<Record<string, string>>): SelectedWorkCopy {
  function read(key: string) {
    const text = fields[key]?.trim();
    if (!text) throw new Error(`Selected Work needs a ${key} field.`);
    return text;
  }
  function slot(key: ProjectSlot): ProjectPreview {
    const id = read(`slot${key}`);
    if (!isProjectId(id)) throw new Error(`Unknown Selected Work project: ${id}`);
    const liveUrl = fields[`${id}-live-url`]?.trim() || undefined;
    if (liveUrl) {
      const url = new URL(liveUrl);
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
        throw new Error(`Selected Work needs a valid live URL for ${id}.`);
      }
    }
    return { id, title: read(`${id}-title`), preview: read(`${id}-preview`), liveUrl };
  }
  const A = slot("A");
  const B = slot("B");
  if (A.id === B.id) throw new Error("Selected Work slots must show different projects.");
  return {
    title,
    slots: { A, B },
    dialogue: { headphones: read("headphones"), visor: read("visor"), mug: read("mug") },
    confirmPrompt: read("confirmPrompt"),
  };
}
