import React, { useState, useRef, useCallback, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { RotateCw, ZoomIn, ZoomOut } from 'lucide-react'

/**
 * Eenvoudige bijsnijder.
 *
 * De preview en de uitvoer gebruiken dezelfde tekenfunctie, zodat het
 * resultaat exact overeenkomt met wat je op het scherm ziet. De schaal
 * wordt één keer toegepast (via ctx.scale) en niet nog eens tegengerekend
 * in de tekengrootte, anders verandert er niets bij zoomen.
 */

const CROP_SIZE = 400
const MIN_SCALE = 1
const MAX_SCALE = 4

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

interface ImageCropperProps {
  imageSrc: string
  onCropComplete: (croppedImage: File) => void
  onCancel: () => void
  isOpen: boolean
}

export const ImageCropper: React.FC<ImageCropperProps> = ({
  imageSrc,
  onCropComplete,
  onCancel,
  isOpen
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null)
  const outputCanvasRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)

  const [scale, setScale] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [imageReady, setImageReady] = useState(false)

  const draw = useCallback((canvas: HTMLCanvasElement | null) => {
    const image = imageRef.current
    if (!canvas || !image || !image.naturalWidth) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = CROP_SIZE
    canvas.height = CROP_SIZE
    ctx.clearRect(0, 0, CROP_SIZE, CROP_SIZE)

    const aspectRatio = image.naturalWidth / image.naturalHeight
    // "Cover": de kleinste kant vult het vierkant, de andere kant loopt
    // er buiten en wordt bijgesneden.
    const baseWidth = aspectRatio >= 1 ? CROP_SIZE * aspectRatio : CROP_SIZE
    const baseHeight = aspectRatio >= 1 ? CROP_SIZE : CROP_SIZE / aspectRatio

    const radians = (rotation * Math.PI) / 180
    const rotationFactor = Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians))
    const required = CROP_SIZE * rotationFactor
    const rotationCorrection = Math.max(required / baseWidth, required / baseHeight)

    const drawWidth = baseWidth * rotationCorrection
    const drawHeight = baseHeight * rotationCorrection

    ctx.save()
    ctx.translate(CROP_SIZE / 2 + position.x, CROP_SIZE / 2 + position.y)
    ctx.rotate(radians)
    // Eén keer schalen; de tekengrootte is al voor cover berekend.
    ctx.scale(scale, scale)
    ctx.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight)
    ctx.restore()
  }, [scale, rotation, position])

  useEffect(() => {
    const image = new Image()
    image.onload = () => {
      imageRef.current = image
      setImageReady(true)
    }
    image.src = imageSrc
  }, [imageSrc])

  useEffect(() => {
    if (!imageReady) return
    draw(previewCanvasRef.current)
  }, [draw, imageReady])

  const handleCrop = useCallback(async () => {
    const canvas = outputCanvasRef.current
    if (!canvas || !imageRef.current) return

    draw(canvas)

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.9)
    })
    if (!blob) return

    const file = new File([blob], 'avatar.webp', { type: 'image/webp' })
    onCropComplete(file)
  }, [draw, onCropComplete])

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onCancel() }}>
      <DialogContent className="max-w-md text-foreground">
        <DialogHeader>
          <DialogTitle>Profielfoto bijsnijden</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="relative w-80 h-80 mx-auto border-2 border-dashed border-border rounded-lg overflow-hidden">
            <canvas
              ref={previewCanvasRef}
              width={CROP_SIZE}
              height={CROP_SIZE}
              className="w-80 h-80 block"
            />
          </div>

          {/* Uitvoer-canvas: buiten beeld, maar wel tekenbaar. */}
          <canvas
            ref={outputCanvasRef}
            width={CROP_SIZE}
            height={CROP_SIZE}
            aria-hidden="true"
            className="pointer-events-none fixed left-[-9999px] top-0 h-px w-px opacity-0"
          />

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
            <Button variant="outline" onClick={onCancel} className="flex-1">
              Annuleren
            </Button>
            <Button onClick={handleCrop} className="flex-1">
              Toepassen
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
