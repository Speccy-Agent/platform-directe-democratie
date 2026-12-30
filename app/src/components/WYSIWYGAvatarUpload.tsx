import React, { useState, useRef, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { supabase } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Upload, Camera, ZoomIn, ZoomOut, RotateCw } from 'lucide-react'
import { Slider } from '@/components/ui/slider'
import { toast } from 'sonner'
import { showErrorToast } from '@/lib/apiError'

/**
 * WYSIWYG-avatarupload.
 *
 * Dit is de component die daadwerkelijk in de app zit: Profile.tsx ->
 * ProfileMainContent.tsx -> WYSIWYGAvatarUpload.
 *
 * De preview en de upload gebruiken exact dezelfde tekenfunctie, zodat wat
 * je ziet ook echt wordt opgeslagen.
 *
 * Belangrijk bij het tekenen: de schaal wordt precies een keer toegepast.
 * ctx.scale(scale) vergroot de afbeelding; de tekengrootte wordt NIET ook
 * nog eens gedeeld door de schaal. Vroeger gebeurde dat wel, waardoor
 * schalen netto niets deed.
 */

const CROP_SIZE = 400
const MIN_SCALE = 1
const MAX_SCALE = 4

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

interface WYSIWYGAvatarUploadProps {
  currentAvatarUrl?: string | null
  onAvatarUpdate: (url: string) => void
  userId: string
  size?: 'sm' | 'md' | 'lg'
}

export const WYSIWYGAvatarUpload: React.FC<WYSIWYGAvatarUploadProps> = ({
  currentAvatarUrl,
  onAvatarUpdate,
  userId,
  size = 'md'
}) => {
  const [uploading, setUploading] = useState(false)
  const [showUploadDialog, setShowUploadDialog] = useState(false)
  const [selectedImage, setSelectedImage] = useState<HTMLImageElement | null>(null)
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [scale, setScale] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement>(null)
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 })

  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-20 w-20',
    lg: 'h-32 w-32'
  }

  /**
   * Tekent de afbeelding in het 400x400-raster.
   *
   * De basisgrootte is een "cover"-maat: de kleinste kant vult 400px, zodat
   * het vierkant altijd volledig gevuld is. Bij rotatie wordt de tekengrootte
   * verhoogd met |cos| + |sin|, want een gedraaid vierkant heeft een grotere
   * as-rechte omhulling nodig om het vierkant te blijven vullen. De
   * gebruikersschaal komt daar bovenop via ctx.scale().
   */
  const drawImageOnCanvas = useCallback((
    canvas: HTMLCanvasElement,
    image: HTMLImageElement,
    scaleValue: number,
    rotationValue: number,
    pos: { x: number; y: number }
  ) => {
    const ctx = canvas.getContext('2d')
    if (!ctx || !image) return

    canvas.width = CROP_SIZE
    canvas.height = CROP_SIZE
    ctx.clearRect(0, 0, CROP_SIZE, CROP_SIZE)

    const naturalWidth = image.naturalWidth || image.width
    const naturalHeight = image.naturalHeight || image.height
    if (!naturalWidth || !naturalHeight) return

    const aspectRatio = naturalWidth / naturalHeight
    const baseWidth = aspectRatio >= 1 ? CROP_SIZE * aspectRatio : CROP_SIZE
    const baseHeight = aspectRatio >= 1 ? CROP_SIZE : CROP_SIZE / aspectRatio

    const radians = (rotationValue * Math.PI) / 180
    const rotationFactor = Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians))
    const required = CROP_SIZE * rotationFactor
    const rotationCorrection = Math.max(required / baseWidth, required / baseHeight)

    const drawWidth = baseWidth * rotationCorrection
    const drawHeight = baseHeight * rotationCorrection

    ctx.save()
    ctx.translate(CROP_SIZE / 2 + pos.x, CROP_SIZE / 2 + pos.y)
    ctx.rotate(radians)
    // De schal werkt nu eenmalig: ctx.scale vergroot de al berekende
    // tekengrootte, in plaats van die tegen een gelijk deel te delen.
    ctx.scale(scaleValue, scaleValue)
    ctx.drawImage(
      image,
      -drawWidth / 2,
      -drawHeight / 2,
      drawWidth,
      drawHeight
    )
    ctx.restore()
  }, [])

  const updatePreview = useCallback(() => {
    if (!selectedImage || !previewCanvasRef.current) return
    drawImageOnCanvas(previewCanvasRef.current, selectedImage, scale, rotation, position)
  }, [selectedImage, scale, rotation, position, drawImageOnCanvas])

  useEffect(() => {
    updatePreview()
  }, [updatePreview])

  // Object-URL van de vorige selectie vrijgeven.
  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [objectUrl])

  const resetCrop = useCallback(() => {
    setScale(1)
    setRotation(0)
    setPosition({ x: 0, y: 0 })
  }, [])

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Afbeelding is te groot. Maximum 10MB toegestaan.')
      return
    }

    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setObjectUrl(url)
      setSelectedImage(img)
      resetCrop()
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      toast.error('Deze afbeelding kon niet worden geladen.')
    }
    img.src = url
  }, [resetCrop])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp']
    },
    maxFiles: 1,
    disabled: uploading
  })

  // ------------------------------------------------------------ slepen
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* pointer capture niet ondersteund */
    }
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY }
    setIsDragging(true)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return
    const canvas = previewCanvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    // Het canvas is 400px breed, maar wordt op scherm kleiner getekend.
    const factor = rect.width ? CROP_SIZE / rect.width : 1
    const dx = (e.clientX - dragRef.current.lastX) * factor
    const dy = (e.clientY - dragRef.current.lastY) * factor
    dragRef.current.lastX = e.clientX
    dragRef.current.lastY = e.clientY
    setPosition(prev => ({
      x: clamp(prev.x + dx, -CROP_SIZE, CROP_SIZE),
      y: clamp(prev.y + dy, -CROP_SIZE, CROP_SIZE)
    }))
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false
    setIsDragging(false)
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* pointer al vrijgegeven */
    }
  }

  // ------------------------------------------------------------ zoomen
  // Met het scrollwiel zoomen, zodat "schuiven" ook echt vergroot.
  useEffect(() => {
    const canvas = previewCanvasRef.current
    if (!canvas) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const factor = Math.exp(-event.deltaY * 0.0015)
      setScale(prev => clamp(prev * factor, MIN_SCALE, MAX_SCALE))
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [selectedImage])

  // ------------------------------------------------------------ upload
  /**
   * Verwijdert de vorige avatar uit de storage-map (best-effort).
   *
   * De URL van de opgeslagen avatar is bijvoorbeeld
   * "/api/storage/avatars/<userId>/avatar-123.webp"; het pad dat de API
   * terug krijgt is dan "<userId>/avatar-123.webp". Alleen bestanden van
   * deze gebruiker worden verwijderd.
   */
  const removeOldAvatar = useCallback(async (oldUrl?: string | null, newPath?: string) => {
    if (!oldUrl) return
    const marker = '/storage/avatars/'
    const index = oldUrl.indexOf(marker)
    if (index === -1) return
    const oldPath = oldUrl.slice(index + marker.length)
    if (!oldPath || oldPath === newPath) return
    if (!oldPath.startsWith(`${userId}/`)) return
    try {
      await supabase.storage.from('avatars').remove([oldPath])
    } catch (error) {
      console.warn('Oude avatar kon niet worden verwijderd:', error)
    }
  }, [userId])

  const uploadAvatar = async () => {
    if (!selectedImage) {
      toast.error('Kies eerst een afbeelding.')
      return
    }
    if (!canvasRef.current) {
      toast.error('Upload mislukt: canvas niet beschikbaar.')
      return
    }

    setUploading(true)
    try {
      // Dezelfde tekening als de preview, maar dan in het uitvoer-canvas.
      drawImageOnCanvas(canvasRef.current, selectedImage, scale, rotation, position)

      // toBlob is asynchroon: er moet echt op gewacht worden, anders gaat
      // de upload verder terwijl de blob nog niet klaar is (en blijft de
      // uploadknop "niets doen" zonder foutmelding).
      const blob = await new Promise<Blob | null>((resolve) => {
        canvasRef.current?.toBlob(resolve, 'image/webp', 0.9)
      })
      if (!blob) throw new Error('De afbeelding kon niet worden omgezet naar webp.')

      const fileName = `${userId}/avatar-${Date.now()}.webp`

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, blob, { upsert: true })

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName)

      // Sla de nieuwe avatar-URL op in het profiel.
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', userId)

      if (updateError) throw updateError

      onAvatarUpdate(publicUrl)
      toast.success('Profielfoto succesvol bijgewerkt!')

      // Oude avatar pas opruimen nadat de nieuwe er staat; anders is er bij
      // een mislukte upload opeens geen profielfoto meer.
      await removeOldAvatar(currentAvatarUrl, fileName)

      setShowUploadDialog(false)
      setSelectedImage(null)
      resetCrop()
    } catch (error) {
      console.error('Upload error:', error)
      showErrorToast(error, 'Fout bij uploaden van profielfoto')
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <div className="relative">
        <Avatar className={sizeClasses[size]}>
          <AvatarImage src={currentAvatarUrl || ''} />
          <AvatarFallback>
            <Camera className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
        {size !== 'sm' && (
          <Button
            variant="outline"
            size="sm"
            aria-label="Profielfoto uploaden"
            className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full p-0"
            onClick={() => setShowUploadDialog(true)}
          >
            <Upload className="h-3 w-3" />
          </Button>
        )}
      </div>

      <Dialog open={showUploadDialog} onOpenChange={(open) => {
        setShowUploadDialog(open)
        if (!open) {
          setSelectedImage(null)
          resetCrop()
        }
      }}>
        <DialogContent className="sm:max-w-lg text-foreground">
          <DialogHeader>
            <DialogTitle>Profielfoto uploaden</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!selectedImage ? (
              <div
                {...getRootProps()}
                className={`
                  border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
                  ${isDragActive ? 'border-primary bg-primary/10' : 'border-border'}
                  ${uploading ? 'pointer-events-none opacity-50' : 'hover:border-primary/60'}
                `}
              >
                <input {...getInputProps()} />
                <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground mb-1">
                  {isDragActive ? 'Sleep de afbeelding hier' : 'Sleep een afbeelding hier of klik om te selecteren'}
                </p>
                <p className="text-xs text-muted-foreground/80">JPG, PNG of WebP, max 10MB</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-center">
                  <p className="text-sm text-muted-foreground mb-2">
                    Schaal, roteer en positioneer je afbeelding. Het resultaat is exact wat je ziet.
                  </p>
                </div>

                <div className="relative">
                  <canvas
                    ref={previewCanvasRef}
                    width={CROP_SIZE}
                    height={CROP_SIZE}
                    className={`w-80 h-80 border-2 border-border rounded-lg mx-auto block touch-none select-none ${
                      isDragging ? 'cursor-grabbing' : 'cursor-grab'
                    }`}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                  />
                  <div className="absolute top-2 left-2 rounded border border-border bg-background/80 px-2 py-1 text-xs text-foreground">
                    Sleep om te verplaatsen, scroll om te zoomen
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <ZoomOut className="w-4 h-4 shrink-0 text-muted-foreground" />
                    <Slider
                      value={[scale]}
                      onValueChange={(value) => setScale(clamp(value[0], MIN_SCALE, MAX_SCALE))}
                      min={MIN_SCALE}
                      max={MAX_SCALE}
                      step={0.05}
                      className="flex-1"
                      aria-label="Zoom"
                    />
                    <ZoomIn className="w-4 h-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm w-14 text-right text-muted-foreground">
                      {Math.round(scale * 100)}%
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <RotateCw className="w-4 h-4 shrink-0 text-muted-foreground" />
                    <Slider
                      value={[rotation]}
                      onValueChange={(value) => setRotation(value[0])}
                      min={0}
                      max={360}
                      step={15}
                      className="flex-1"
                      aria-label="Rotatie"
                    />
                    <span className="text-sm w-12 text-right text-muted-foreground">{rotation}°</span>
                  </div>
                </div>

                <div className="flex space-x-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedImage(null)
                      resetCrop()
                    }}
                    className="flex-1"
                  >
                    Andere foto
                  </Button>
                  <Button
                    onClick={uploadAvatar}
                    disabled={uploading}
                    className="flex-1"
                  >
                    {uploading ? 'Uploaden...' : 'Upload'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Uitvoer-canvas: buiten beeld maar wel tekenbaar (display:none zou
          het tekenen onbetrouwbaar maken op sommige browsers). */}
      <canvas
        ref={canvasRef}
        width={CROP_SIZE}
        height={CROP_SIZE}
        aria-hidden="true"
        className="pointer-events-none fixed left-[-9999px] top-0 h-px w-px opacity-0"
      />
    </>
  )
}
