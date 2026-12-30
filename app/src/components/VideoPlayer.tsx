
import React from 'react'

interface VideoPlayerProps {
  videoUrl: string
  videoType: 'youtube' | 'vimeo' | null
}

const VideoPlayer = ({ videoUrl, videoType }: VideoPlayerProps) => {
  if (!videoUrl || !videoType) return null

  const getEmbedUrl = (url: string, type: 'youtube' | 'vimeo') => {
    if (type === 'youtube') {
      // Extract video ID from various YouTube URL formats
      const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/)?.[1]
      return videoId ? `https://www.youtube.com/embed/${videoId}` : url
    } else if (type === 'vimeo') {
      // Extract video ID from Vimeo URL
      const videoId = url.match(/vimeo\.com\/(\d+)/)?.[1]
      return videoId ? `https://player.vimeo.com/video/${videoId}` : url
    }
    return url
  }

  const embedUrl = getEmbedUrl(videoUrl, videoType)

  return (
    <div className="aspect-video w-full">
      <iframe
        src={embedUrl}
        title="Video speler"
        className="w-full h-full rounded-lg"
        allowFullScreen
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      />
    </div>
  )
}

export default VideoPlayer
