"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import type { CmsAsset, CmsEntry, CmsFields, CmsKind } from "../../../cms/model";
import { hasPhotoApproval, imagePermissionLabel, requiredFieldErrors, requiredText } from "../../../cms/required-fields";
import { memberRole, professorId, studentRoles, studentStatuses } from "@/data/member-roles";
import { Feedback } from "./feedback";
import styles from "./dashboard.module.css";

export const sectionLabels: Record<CmsKind, string> = {
  home: "Home", about: "About", researchArea: "Research", project: "Projects", person: "People", publication: "Publications",
};

export function entryLabel(entry: CmsEntry) {
  return entry.draft.name || entry.draft.title || (entry.kind === "home" || entry.kind === "about" ? sectionLabels[entry.kind] : entry.id || "New record");
}

type FieldName = Exclude<keyof CmsFields, "authors" | "relatedIds" | "links" | "skills" | "year">;
const placeholders: Partial<Record<FieldName, string>> = {
  description: "Describe the work in a few sentences",
  interests: "List member-approved research interests",
  profileUrl: "https://",
  websiteUrl: "https://",
  paperUrl: "https://",
  codeUrl: "https://",
  demoUrl: "https://",
};

function RequiredMark() {
  return <span aria-hidden="true" className={styles.required}> *</span>;
}
type EditorProps = {
  value: CmsEntry;
  entries: CmsEntry[];
  assets: CmsAsset[];
  supportsAlternateName: boolean;
  dirty: boolean;
  busy: boolean;
  saved: boolean;
  saveFeedback: ReactNode;
  dangerFeedback: ReactNode;
  onChange: (entry: CmsEntry) => void;
  onSave: () => void;
  onAction: (action: "publish" | "unpublish" | "delete") => void;
  onReload: () => void;
  onUpload: (file: File) => Promise<CmsAsset>;
  getImageUrl: (id: string) => Promise<string>;
};

export default function Editor({ value, entries, assets, supportsAlternateName, dirty, busy, saved, saveFeedback, dangerFeedback, onChange, onSave, onAction, onReload, onUpload, getImageUrl }: EditorProps) {
  const { draft: fields, kind } = value;
  const [preview, setPreview] = useState({ id: "", url: "" });
  const [photoError, setPhotoError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [refreshingPhoto, setRefreshingPhoto] = useState(false);
  const [attemptedSave, setAttemptedSave] = useState(false);
  const selectedPhoto = assets.find(asset => asset.id === fields.photoId);
  const errors = attemptedSave ? requiredFieldErrors(kind, fields, value.order) : {};

  useEffect(() => {
    let cancelled = false;
    if (!fields.photoId) return;
    const id = fields.photoId;
    getImageUrl(id).then(url => { if (!cancelled) setPreview({ id, url }); }).catch(() => { if (!cancelled) setPhotoError("The image could not be loaded. Use Refresh image to try again."); });
    return () => { cancelled = true; };
  }, [fields.photoId, getImageUrl]);

  function update<K extends keyof CmsFields>(key: K, next: CmsFields[K]) {
    onChange({ ...value, draft: { ...fields, [key]: next } });
  }

  function selectImage(photoId?: string) {
    setPreview({ id: "", url: "" });
    setPhotoError("");
    setPhotoMessage("");
    onChange({
      ...value,
      draft: { ...fields, photoId, photoAlt: undefined, photoApprovedId: undefined, photoSource: undefined, photoSourceUrl: undefined, photoPermission: undefined },
    });
  }

  function inputStatus(name: keyof typeof errors, required: boolean, hint?: string) {
    return {
      name, required, "aria-invalid": errors[name] ? true : undefined,
      "aria-describedby": [hint, errors[name] && `cms-${name}-error`].filter(Boolean).join(" ") || undefined,
    };
  }

  function fieldError(name: keyof typeof errors) {
    return errors[name] && <small id={`cms-${name}-error`} className={styles.fieldError}>{errors[name]}</small>;
  }

  function field(name: FieldName, label: string, multiline = false, type = "text") {
    const required = Object.hasOwn(requiredText[kind], name) || !!fields.photoId && name === "photoAlt";
    const shared = { ...inputStatus(name, required), "aria-label": label,
      placeholder: placeholders[name] ?? label, value: fields[name] ?? "",
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(name, event.target.value), disabled: busy };
    return <label className={styles.field} key={name}><span>{label}{required && <RequiredMark />}</span>{multiline ? <textarea {...shared} rows={4} /> : <input {...shared} type={type} />}{fieldError(name)}</label>;
  }

  const related = entries.filter(entry => entry.id !== value.id && !["home", "about"].includes(entry.kind));
  const singleton = kind === "home" || kind === "about";
  const professor = kind === "person" && value.id === professorId;

  return (
    <section className={styles.editor} aria-labelledby="editor-heading">
      <div className={styles.editorHeading}>
        <h2 id="editor-heading" tabIndex={-1}>{saved ? entryLabel(value) : `Add ${sectionLabels[kind].toLowerCase()} record`}</h2>
        <span className={styles.hint}>{dirty ? "Unsaved changes" : value.published ? "Published version available" : "Draft"}</span>
      </div>
      <form className={styles.form} autoComplete="off" noValidate onSubmit={event => {
        event.preventDefault();
        if (busy) return;
        const form = event.currentTarget;
        if (Object.keys(requiredFieldErrors(kind, fields, value.order)).length) {
          setAttemptedSave(true);
          requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
          return;
        }
        if (!form.reportValidity()) return;
        setAttemptedSave(false);
        onSave();
      }}>
        <p className={styles.hint}>Fields marked <span className={styles.required}>*</span> are required to save a draft.</p>
        <div className={styles.pair}>
          {saved && <label className={styles.field}>Record ID<input aria-label="Record ID" aria-describedby="cms-id-help" value={value.id} readOnly /><small id="cms-id-help">Used by links and related records.</small></label>}
          <label className={styles.field}><span>Display order<RequiredMark /></span><input {...inputStatus("order", true, "cms-order-help")} aria-label="Display order" type="number" min="0" max="100000" step="1" value={Number.isNaN(value.order) ? "" : value.order} disabled={busy} onChange={event => onChange({ ...value, order: event.target.valueAsNumber })} />{fieldError("order")}<small id="cms-order-help">Lower values appear first. Publications remain newest first.</small></label>
        </div>
        {kind === "home" && field("text", "Introduction", true)}
        {kind === "about" && <>
          {field("introduction", "Introduction", true)}
          {field("vision", "Vision", true)}
          {field("mission", "Mission", true)}
          {field("philosophy", "Research approach", true)}
        </>}
        {(kind === "researchArea" || kind === "project") && <>
          {field("title", "Title")}
          {kind === "project" && field("subtitle", "Subtitle")}
          {field("description", "Description", true)}
          {field("category", "Category")}
        </>}
        {kind === "person" && <>
          <div className={styles.pair}>{field("name", "Name")}
            <label className={styles.field}><span>Role{!professor && <RequiredMark />}</span>
              {professor ? <input aria-label="Role" value="Professor" readOnly /> : <select {...inputStatus("role", true)} aria-label="Role" value={memberRole(fields.role) ?? ""} disabled={busy} onChange={event => update("role", event.target.value)}>
                <option value="">Select a student role</option>
                {studentRoles.map(role => <option key={role}>{role}</option>)}
              </select>}
              {fieldError("role")}
            </label>
          </div>
          {!professor && <label className={styles.field}>Status
            <select value={fields.status ?? ""} disabled={busy} onChange={event => update("status", (event.target.value || undefined) as CmsFields["status"])}>
              <option value="">Select status</option>
              {Object.entries(studentStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>}
          {supportsAlternateName && field("alternateName", "Alternate name (optional)")}
          <div className={styles.pair}>{field("studentId", "Student ID")}{field("email", "Email", false, "email")}</div>
          <div className={styles.pair}>{field("nationality", "Nationality")}{field("initials", "Portrait initials")}</div>
          {field("interests", "Research interests", true)}
          <label className={styles.field}>
            Skills
            <textarea name="skills" rows={4} placeholder="One skill per line" value={(fields.skills ?? []).join("\n")} disabled={busy}
              onChange={event => update("skills", event.target.value.split("\n"))} />
            <small>Enter one skill per line.</small>
          </label>
          {field("websiteUrl", "Personal website URL", false, "url")}
          {field("profileUrl", "Official profile URL", false, "url")}
        </>}
        {kind === "publication" && <>
          {field("title", "Publication title")}
          <label className={styles.field}><span>Authors, in citation order<RequiredMark /></span><textarea {...inputStatus("authors", true, "cms-authors-help")} aria-label="Authors, in citation order" placeholder="One author per line" rows={5} value={(fields.authors ?? []).join("\n")} disabled={busy} onChange={event => update("authors", event.target.value.split("\n"))} />{fieldError("authors")}<small id="cms-authors-help">Preserve the published author order.</small></label>
          {field("venue", "Venue")}
        </>}
        {(kind === "publication" || kind === "project") && <label className={styles.field}><span>Year{kind === "publication" && <RequiredMark />}</span><input {...inputStatus("year", kind === "publication")} aria-label="Year" placeholder="YYYY" type="number" min="1900" max={new Date().getFullYear() + 1} step="1" value={fields.year ?? ""} disabled={busy} onChange={event => update("year", event.target.value === "" ? undefined : event.target.valueAsNumber)} />{fieldError("year")}</label>}
        {(kind === "publication" || kind === "project") && field("paperUrl", "Paper URL", false, "url")}
        {kind === "project" && <>
          {field("codeUrl", "Code URL", false, "url")}
          {field("demoUrl", "Demo URL", false, "url")}
        </>}
        {(kind === "project" || kind === "person") && (
          <fieldset className={styles.fieldset}><legend>{kind === "person" ? "Social and professional links" : "Other resources"}</legend>
            {(fields.links ?? []).map((link, index) => <div className={styles.linkRow} key={index}>
              <label className={styles.field}>Link label<input value={link.label} disabled={busy} onChange={event => update("links", fields.links!.map((current, i) => i === index ? { ...current, label: event.target.value } : current))} /></label>
              <label className={styles.field}>URL<input type="url" value={link.href} disabled={busy} onChange={event => update("links", fields.links!.map((current, i) => i === index ? { ...current, href: event.target.value as typeof link.href } : current))} /></label>
              <button className="button button-secondary" type="button" disabled={busy} aria-label={`Remove resource ${index + 1}`} onClick={() => update("links", fields.links!.filter((_, i) => i !== index))}>Remove</button>
            </div>)}
            <div className={styles.actions}><button className="button button-secondary" type="button" disabled={busy} onClick={() => update("links", [...(fields.links ?? []), { label: "", href: "" as `https://${string}` }])}>Add resource</button></div>
          </fieldset>
        )}
        {(kind === "about" || kind === "person") && <fieldset className={styles.fieldset}><legend>{kind === "person" ? "Portrait" : "Environment image"}</legend>
          <div className={styles.photo}>
            {/* The source is a short-lived authenticated URL, never a public storage credential. */}
            {fields.photoId && preview.id === fields.photoId && preview.url && <Image unoptimized src={preview.url} alt={fields.photoAlt || "Selected image"} width={128} height={128} onError={() => setPhotoError("The image preview is unavailable. Use Refresh image to try again.")} />}
            {selectedPhoto && <p className={styles.hint}>{selectedPhoto.width} × {selectedPhoto.height} px</p>}
          </div>
          <label className={styles.field}>Upload image<input aria-label="Upload image" aria-describedby="cms-upload-help" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setPhotoError("");
            setPhotoMessage("");
            if (file.size > 5 * 1024 * 1024) { setPhotoError("Choose an image smaller than 5 MB."); return; }
            try {
              selectImage((await onUpload(file)).id);
              setPhotoMessage("Image uploaded. Add its description and confirm permission before saving.");
            }
            catch (error) { setPhotoError(error instanceof Error ? error.message : "Image upload failed."); }
          }} /><small id="cms-upload-help">JPEG, PNG or WebP, up to 5 MB. No photograph is required.</small></label>
          {fields.photoId && <div className={styles.actions}>
            <button type="button" className="button button-secondary" disabled={busy || refreshingPhoto} onClick={async () => {
              const id = fields.photoId!;
              setRefreshingPhoto(true);
              setPhotoError("");
              setPhotoMessage("");
              try {
                setPreview({ id, url: await getImageUrl(id) });
                setPhotoMessage("Image preview refreshed.");
              } catch (error) {
                setPhotoError(error instanceof Error ? error.message : "The image preview is unavailable. Try again.");
              } finally { setRefreshingPhoto(false); }
            }}>{refreshingPhoto ? "Refreshing…" : "Refresh image"}</button>
            <button type="button" className="button button-secondary" disabled={busy || refreshingPhoto} onClick={() => {
              selectImage();
              setPhotoMessage("Image removed from the form. Save the draft to keep this change.");
            }}>Remove image</button>
          </div>}
          <Feedback error={photoError} message={photoMessage} />
          {fields.photoId && <>
            {field("photoAlt", "Image description (alt text)")}
            <div>
              <label className={styles.choice}>
                <input {...inputStatus("photoApprovedId", true)} type="checkbox" checked={hasPhotoApproval(fields)} disabled={busy}
                  onChange={event => update("photoApprovedId", event.target.checked ? fields.photoId : "")} />
                <span>{imagePermissionLabel}<RequiredMark /></span>
              </label>
              {fieldError("photoApprovedId")}
            </div>
          </>}
        </fieldset>}
        {!singleton && <fieldset className={styles.fieldset}><legend>Related records</legend>
          {related.length ? <div className={styles.choices}>{related.map(entry => <label key={entry.id} className={styles.choice}>
            <input type="checkbox" disabled={busy} checked={fields.relatedIds?.includes(entry.id) ?? false} onChange={event => update("relatedIds", event.target.checked ? [...(fields.relatedIds ?? []), entry.id] : fields.relatedIds?.filter(id => id !== entry.id))} />
            <span>{entryLabel(entry)} <small>({sectionLabels[entry.kind]}{entry.published ? "" : ", draft"})</small></span>
          </label>)}</div> : <p className={styles.hint}>No other records are available.</p>}
          <p className={styles.hint}>Related records must be published before this record can reference them publicly.</p>
        </fieldset>}
        {saveFeedback}
        <div className={styles.actions}>
          <button className="button" type="submit" disabled={busy}>{busy ? "Working…" : "Save draft"}</button>
          {saved && <button className="button button-secondary" type="button" disabled={busy || dirty} onClick={() => onAction("publish")}>Publish saved draft</button>}
          {saved && <button className={styles.textButton} type="button" disabled={busy} onClick={() => { setAttemptedSave(false); onReload(); }}>Reload saved version</button>}
        </div>
        {dirty && saved && <p className={styles.hint}>Save your changes before publishing.</p>}
        {saved && !singleton && !professor && <div className={styles.destructiveActions}>
          {value.published ? (
            <button className={`button button-secondary ${styles.dangerOutline}`} type="button" disabled={busy || dirty} onClick={() => onAction("unpublish")}>Unpublish</button>
          ) : kind !== "person" ? (
            <button className={`button button-secondary ${styles.dangerOutline}`} type="button" disabled={busy} onClick={() => onAction("delete")}>Delete draft</button>
          ) : null}
          {kind === "person" && <button className={`button ${styles.dangerFilled}`} type="button" disabled={busy || dirty} onClick={() => onAction("delete")}>Delete member</button>}
        </div>}
        {dangerFeedback}
      </form>
    </section>
  );
}
