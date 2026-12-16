/**
 * Uses the native iOS/Android Share Sheet when available, otherwise copies the
 * link to clipboard and returns how it was shared.
 */
export async function shareOrCopyUrl(params: {
  title: string;
  text?: string;
  url: string;
}): Promise<"native" | "copied"> {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  ) {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
      });
      return "native";
    } catch (err) {
      // If user dismissed native share sheet, don't overwrite clipboard unless aborted
      if (err instanceof Error && err.name === "AbortError") {
        return "native";
      }
    }
  }

  await navigator.clipboard.writeText(params.url);
  return "copied";
}
