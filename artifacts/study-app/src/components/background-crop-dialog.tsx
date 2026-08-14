import { useCallback, useEffect, useRef, useState } from "react";
import { Crop, RotateCcw, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

interface BackgroundCropDialogProps {
  open: boolean;
  imageUrl: string;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

const MAX_EXPORT_WIDTH = 1600;
const EXPORT_QUALITY = 0.82;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function BackgroundCropDialog({
  open,
  imageUrl,
  onCancel,
  onConfirm,
}: BackgroundCropDialogProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  // Load the image (and reset the crop) each time the dialog opens.
  useEffect(() => {
    if (!open || !imageUrl) return;
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setImage(null);

    const img = new Image();
    img.onload = () => setImage(img);
    img.onerror = () => setImage(null);
    img.src = imageUrl;
  }, [open, imageUrl]);

  // Measure the crop viewport (and again whenever the dialog resizes).
  useEffect(() => {
    if (!open) return;
    const el = viewportRef.current;
    if (!el) return;

    const measure = () => {
      // Use layout size (not getBoundingClientRect) so the open/close
      // transform animation doesn't skew the measured viewport.
      setViewport({ w: el.clientWidth, h: el.clientHeight });
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);

  const iw = image?.naturalWidth ?? 1;
  const ih = image?.naturalHeight ?? 1;
  const vw = viewport.w || 1;
  const vh = viewport.h || 1;

  // Cover the viewport at zoom = 1, then scale/pan from there.
  const baseScale = Math.max(vw / iw, vh / ih);
  const scale = baseScale * zoom;
  const displayW = iw * scale;
  const displayH = ih * scale;

  const clampPan = useCallback(
    (p: { x: number; y: number }, z: number) => {
      const s = baseScale * z;
      return {
        x: clamp(p.x, -(iw * s - vw) / 2, (iw * s - vw) / 2),
        y: clamp(p.y, -(ih * s - vh) / 2, (ih * s - vh) / 2),
      };
    },
    [baseScale, iw, ih, vw, vh],
  );

  const clampedPan = clampPan(pan, zoom);
  const imgLeft = vw / 2 - displayW / 2 + clampedPan.x;
  const imgTop = vh / 2 - displayH / 2 + clampedPan.y;

  const handleZoomChange = (value: number[]) => {
    const nextZoom = clamp(value[0] ?? 1, MIN_ZOOM, MAX_ZOOM);
    setZoom(nextZoom);
    setPan((prev) => clampPan(prev, nextZoom));
  };

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!image) return;
    viewportRef.current?.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    setPan({
      x: drag.startPanX + (e.clientX - drag.startX),
      y: drag.startPanY + (e.clientY - drag.startY),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== e.pointerId) return;
    dragRef.current = null;
    viewportRef.current?.releasePointerCapture(e.pointerId);
    setPan((prev) => clampPan(prev, zoom));
  };

  const handleConfirm = () => {
    if (!image) return;

    const s = baseScale * zoom;
    const left = vw / 2 - (iw * s) / 2 + clampedPan.x;
    const top = vh / 2 - (ih * s) / 2 + clampedPan.y;

    // Map the visible viewport back into the source image's coordinates.
    const srcX = clamp(-left / s, 0, iw);
    const srcY = clamp(-top / s, 0, ih);
    const srcW = clamp(vw / s, 1, iw - srcX);
    const srcH = clamp(vh / s, 1, ih - srcY);

    const outW = Math.min(Math.round(vw), MAX_EXPORT_WIDTH);
    const outH = Math.max(1, Math.round(outW * (srcH / srcW)));

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(image, srcX, srcY, srcW, srcH, 0, 0, outW, outH);

    onConfirm(canvas.toDataURL("image/jpeg", EXPORT_QUALITY));
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crop className="h-5 w-5 text-muted-foreground" />
            Crop background
          </DialogTitle>
          <DialogDescription>
            Drag the image to reposition it and use the slider to zoom. The
            visible area is what will be saved.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative h-64 sm:h-72 w-full overflow-hidden rounded-lg border border-border/60 bg-black/60 touch-none select-none cursor-move"
          >
            {!image ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="h-6 w-6 text-white/70 animate-spin" />
              </div>
            ) : (
              <img
                src={imageUrl}
                alt=""
                draggable={false}
                className="absolute max-w-none"
                style={{
                  width: displayW,
                  height: displayH,
                  left: imgLeft,
                  top: imgTop,
                  userSelect: "none",
                }}
              />
            )}
            {/* Guides */}
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/20" />
              <div className="absolute top-1/2 left-0 right-0 h-px bg-white/20" />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground whitespace-nowrap">Zoom</span>
            <Slider
              value={[zoom]}
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              onValueChange={handleZoomChange}
              disabled={!image}
              aria-label="Zoom"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleReset}
              disabled={!image}
              aria-label="Reset crop"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={!image}>
            Save background
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
