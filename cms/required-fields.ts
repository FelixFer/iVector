import type { CmsFields, CmsKind } from "./model.ts";

export const requiredText = {
  home: { text: "Introduction" },
  about: { introduction: "Introduction" },
  researchArea: { title: "Title", description: "Description" },
  project: { title: "Title", description: "Description" },
  person: { name: "Name", role: "Role" },
  publication: { title: "Publication title", venue: "Venue" },
} satisfies Record<CmsKind, Partial<Record<keyof CmsFields, string>>>;

export const imagePermissionLabel = "I own this image or have permission to publish it.";

export function hasPhotoApproval(fields: CmsFields) {
  if (!fields.photoId) return false;
  return fields.photoApprovedId === undefined
    ? !!(fields.photoSource?.trim() && fields.photoPermission?.trim())
    : fields.photoApprovedId === fields.photoId;
}

export function requiredFieldErrors(kind: CmsKind, fields: CmsFields, order?: number) {
  const errors: Partial<Record<keyof CmsFields | "order", string>> = {};
  if (order !== undefined && (!Number.isSafeInteger(order) || order < 0 || order > 100000)) {
    errors.order = Number.isNaN(order) ? "Display order is required." : "Enter a whole number from 0 to 100000.";
  }
  for (const [key, label] of Object.entries(requiredText[kind])) {
    const field = key as keyof CmsFields;
    const value = fields[field];
    if (typeof value !== "string" || !value.trim()) errors[field] = `${label} is required.`;
  }
  if (kind === "publication") {
    if (!fields.authors?.some(author => author.trim())) errors.authors = "Enter at least one author.";
    if (fields.year === undefined) errors.year = "Year is required.";
  }
  if (fields.photoId) {
    if (!fields.photoAlt?.trim()) errors.photoAlt = "Image description is required.";
    if (!hasPhotoApproval(fields)) errors.photoApprovedId = "Confirm you have permission to publish this image.";
  }
  return errors;
}
