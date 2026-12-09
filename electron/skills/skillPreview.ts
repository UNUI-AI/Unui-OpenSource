import { LIBRARY_ORIGIN } from "../shared/libraryMedia";
import type { SkillRecord } from "./skillStore";

export function skillPreviewUrl(record: SkillRecord): string {
  const preview = record.curation?.preview;
  if (!preview || record.origin !== "builtin" || record.manifestError) return "";
  return LIBRARY_ORIGIN + "/skills/" + encodeURIComponent(record.directoryName) + "/" + preview.path.split("/").map(encodeURIComponent).join("/");
}
