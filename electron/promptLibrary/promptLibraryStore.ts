import { clientResources } from "../clientResources/runtime";
import type { LibraryPrompt } from "../shared/contracts/promptLibrary";

// The ETag catalog is hydrated before reads and shared with the resource browser.
export async function getPromptLibrary(): Promise<LibraryPrompt[]> {
  return clientResources()
    .catalog()
    .prompts.map((item) => {
      const mediaType = item.modes?.includes("video") ? "video" : "image";
      return {
        id: "remote:" + item.slug,
        title: item.name,
        prompt: item.body || "",
        mediaUrl: item.media_url || "",
        mediaType: item.media_type || mediaType,
        promptType: mediaType,
        origin: "public",
        source: "Unui",
        sourceId: "localProvider",
        sourceUrl: "",
        modes: item.modes || [],
        tags: [item.category || "", ...(item.modes || []), ...(item.tags || [])].filter(Boolean),
      };
    });
}
