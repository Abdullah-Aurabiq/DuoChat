import React, { useState, useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, ZoomIn, ZoomOut, RotateCw, Download } from "lucide-react";

interface MediaViewerProps {
  isOpen: boolean;
  onClose: () => void;
  mediaUrl: string;
  mediaType: "image" | "video";
  caption?: string;
}

export function MediaViewer({ isOpen, onClose, mediaUrl, mediaType, caption }: MediaViewerProps) {
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setScale(1);
      setRotation(0);
    }
  }, [isOpen]);

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev * 1.2, 5));
  };

  const handleZoomOut = () => {
    setScale(prev => Math.max(prev / 1.2, 0.1));
  };

  const handleRotate = () => {
    setRotation(prev => (prev + 90) % 360);
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = mediaUrl;
    link.download = mediaUrl.split('/').pop() || 'media';
    link.click();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!isOpen) return;
    
    switch (event.key) {
      case 'Escape':
        onClose();
        break;
      case '+':
      case '=':
        handleZoomIn();
        break;
      case '-':
        handleZoomOut();
        break;
      case 'r':
      case 'R':
        handleRotate();
        break;
    }
  };

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[95vw] max-h-[95vh] p-0 bg-black/95 border-0">
        {/* Header with controls */}
        <div className="absolute top-4 left-4 right-4 z-10 flex justify-between items-center">
          <div className="flex gap-2">
            {mediaType === "image" && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleZoomIn}
                  className="text-white hover:bg-white/20"
                  data-testid="button-zoom-in"
                >
                  <ZoomIn className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleZoomOut}
                  className="text-white hover:bg-white/20"
                  data-testid="button-zoom-out"
                >
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRotate}
                  className="text-white hover:bg-white/20"
                  data-testid="button-rotate"
                >
                  <RotateCw className="h-4 w-4" />
                </Button>
              </>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDownload}
              className="text-white hover:bg-white/20"
              data-testid="button-download"
            >
              <Download className="h-4 w-4" />
            </Button>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-white hover:bg-white/20"
            data-testid="button-close-viewer"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Media content */}
        <div className="flex items-center justify-center min-h-[400px] p-16">
          {mediaType === "image" ? (
            <img
              src={mediaUrl}
              alt="Full size view"
              className="max-w-full max-h-full object-contain cursor-zoom-in"
              style={{
                transform: `scale(${scale}) rotate(${rotation}deg)`,
                transition: 'transform 0.2s ease-in-out'
              }}
              onClick={handleZoomIn}
              data-testid="img-fullscreen"
            />
          ) : (
            <video
              src={mediaUrl}
              controls
              className="max-w-full max-h-full object-contain"
              autoPlay
              data-testid="video-fullscreen"
            />
          )}
        </div>

        {/* Caption */}
        {caption && caption !== "📷 Image" && caption !== "🎬 Video" && (
          <div className="absolute bottom-4 left-4 right-4 z-10">
            <div className="bg-black/60 backdrop-blur-sm rounded-lg p-3">
              <p className="text-white text-sm" data-testid="text-caption">
                {caption}
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}