export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg']
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024

export interface FileValidation {
  valid: boolean
  error?: string
}

export function validateImageFile(file: File): FileValidation {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return { valid: false, error: 'Only PNG and JPG images are supported.' }
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { valid: false, error: 'Image is larger than the 8 MB limit.' }
  }
  return { valid: true }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function validateUrl(value: string): FileValidation {
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) {
      return { valid: false, error: 'URL must start with http:// or https://.' }
    }
    return { valid: true }
  } catch {
    return { valid: false, error: 'Enter a valid public URL.' }
  }
}
