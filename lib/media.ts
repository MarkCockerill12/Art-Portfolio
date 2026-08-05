/**
 * Browser-side media processing for the admin uploader.
 * Everything runs on the user's device (canvas + WebP), so the API route only
 * ever proxies already-optimised bytes to R2.
 */

/** Converts an image to WebP, optionally downscaling to `maxWidth`. */
export function imageToWebp(imageFile: File | Blob, quality: number, maxWidth?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const objectUrl = URL.createObjectURL(imageFile)

    const cleanup = () => URL.revokeObjectURL(objectUrl)

    img.onload = () => {
      try {
        let { naturalWidth: width, naturalHeight: height } = img

        if (maxWidth && width > maxWidth) {
          height = Math.round(height * (maxWidth / width))
          width = maxWidth
        }

        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height

        const ctx = canvas.getContext("2d")
        if (!ctx) {
          cleanup()
          reject(new Error("Failed to get 2D canvas context"))
          return
        }

        ctx.drawImage(img, 0, 0, width, height)
        canvas.toBlob(
          (blob) => {
            cleanup()
            if (blob) resolve(blob)
            else reject(new Error("Canvas toBlob output is null"))
          },
          "image/webp",
          quality,
        )
      } catch (err) {
        cleanup()
        reject(err)
      }
    }

    img.onerror = () => {
      cleanup()
      reject(new Error("Failed to load image for processing"))
    }

    img.src = objectUrl
  })
}

/** Grabs a poster frame (0.5s in) from a video file as WebP. */
export function extractVideoFrame(videoFile: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video")
    const objectUrl = URL.createObjectURL(videoFile)
    const cleanup = () => URL.revokeObjectURL(objectUrl)

    video.preload = "auto"
    video.muted = true
    video.playsInline = true

    video.onloadeddata = () => {
      video.currentTime = 0.5
    }

    video.onseeked = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight

        const ctx = canvas.getContext("2d")
        if (!ctx) {
          cleanup()
          reject(new Error("Failed to get canvas context"))
          return
        }

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(
          (blob) => {
            cleanup()
            if (blob) resolve(blob)
            else reject(new Error("Canvas toBlob failed"))
          },
          "image/webp",
          0.85,
        )
      } catch (err) {
        cleanup()
        reject(err)
      }
    }

    video.onerror = () => {
      cleanup()
      reject(new Error("Error loading video for frame capture"))
    }

    video.src = objectUrl
  })
}
