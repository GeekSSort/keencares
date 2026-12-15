import { useRef, useState, type DragEvent } from "react"

/** The picture files in a drop or a file box, others left out (a PDF dropped by mistake is not uploaded). */
export const imageFiles = (list: FileList | null | undefined): File[] => Array.from(list ?? []).filter((f) => f.type.startsWith("image/"))

/**
 * Let picture files be dropped onto a box from the computer (the browser's own drag and drop: no library).
 * Spread `props` on the box and use `over` to light it up while files are held over it.
 * A drag of anything that is not files (a card being reordered, selected text) is ignored.
 */
export function useFileDrop(onFiles: (files: File[]) => void, { disabled = false } = {}) {
  const [over, setOver] = useState(false)
  const depth = useRef(0) // dragenter / dragleave fire for every child: count them so the box does not flicker
  const files = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files")
  const props = {
    onDragEnter: (e: DragEvent) => { if (disabled || !files(e)) return; e.preventDefault(); depth.current += 1; setOver(true) },
    onDragOver: (e: DragEvent) => { if (disabled || !files(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy" },
    onDragLeave: (e: DragEvent) => { if (disabled || !files(e)) return; depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false) },
    onDrop: (e: DragEvent) => {
      if (disabled || !files(e)) return
      e.preventDefault()
      depth.current = 0
      setOver(false)
      onFiles(imageFiles(e.dataTransfer.files))
    },
  }
  return { over, props }
}
