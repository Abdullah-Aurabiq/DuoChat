import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Camera, Upload, Image as ImageIcon, Video, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface AttachmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendMedia: (file: File, caption?: string) => void;
}

export function AttachmentModal({ isOpen, onClose, onSendMedia }: AttachmentModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const { toast } = useToast();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Check file size (100MB limit)
      if (file.size > 100 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please select a file smaller than 100MB",
          variant: "destructive",
        });
        return;
      }

      setSelectedFile(file);
      
      // Create preview
      if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
        const reader = new FileReader();
        reader.onload = (e) => setPreview(e.target?.result as string);
        reader.readAsDataURL(file);
      }
    }
  };

  const compressImage = (file: File, quality: number = 0.8): Promise<File> => {
    return new Promise((resolve) => {
      if (!file.type.startsWith('image/')) {
        resolve(file);
        return;
      }

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      const img = new Image();
      
      img.onload = () => {
        // Calculate new dimensions (max 1920px width)
        const maxWidth = 1920;
        const maxHeight = 1920;
        let { width, height } = img;
        
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width *= ratio;
          height *= ratio;
        }
        
        canvas.width = width;
        canvas.height = height;
        
        ctx.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, {
                type: file.type,
                lastModified: Date.now(),
              });
              resolve(compressedFile);
            } else {
              resolve(file);
            }
          },
          file.type,
          quality
        );
      };
      
      img.src = URL.createObjectURL(file);
    });
  };

  const handleSend = async () => {
    if (selectedFile) {
      let fileToSend = selectedFile;
      
      // Compress image if it's an image
      if (selectedFile.type.startsWith('image/')) {
        fileToSend = await compressImage(selectedFile);
      }
      
      onSendMedia(fileToSend, caption);
      handleClose();
    }
  };

  const handleClose = () => {
    setSelectedFile(null);
    setCaption("");
    setPreview(null);
    onClose();
  };

  const handlePaste = async (event: React.ClipboardEvent) => {
    const items = event.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          setSelectedFile(file);
          const reader = new FileReader();
          reader.onload = (e) => setPreview(e.target?.result as string);
          reader.readAsDataURL(file);
        }
        break;
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md" onPaste={handlePaste}>
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            Send Media
            <Button variant="ghost" size="sm" onClick={handleClose}>
              <X className="h-4 w-4" />
            </Button>
          </DialogTitle>
        </DialogHeader>
        
        {!selectedFile ? (
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground text-center">
              Choose media to send or paste from clipboard
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col items-center gap-2 p-6 border border-dashed rounded-lg cursor-pointer hover:bg-muted/50">
                <ImageIcon className="h-8 w-8 text-muted-foreground" />
                <span className="text-sm">Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                  data-testid="input-image"
                />
              </label>
              
              <label className="flex flex-col items-center gap-2 p-6 border border-dashed rounded-lg cursor-pointer hover:bg-muted/50">
                <Video className="h-8 w-8 text-muted-foreground" />
                <span className="text-sm">Video</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleFileSelect}
                  className="hidden"
                  data-testid="input-video"
                />
              </label>
            </div>
            
            <div className="text-xs text-muted-foreground text-center">
              Maximum file size: 100MB
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Preview */}
            <div className="relative bg-muted rounded-lg overflow-hidden">
              {selectedFile.type.startsWith('image/') ? (
                <img 
                  src={preview || ""} 
                  alt="Preview" 
                  className="w-full h-64 object-cover"
                />
              ) : (
                <video 
                  src={preview || ""} 
                  className="w-full h-64 object-cover"
                  controls
                />
              )}
            </div>
            
            {/* Caption */}
            <Textarea
              placeholder="Add a caption..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="resize-none"
              rows={3}
              data-testid="input-caption"
            />
            
            {/* Actions */}
            <div className="flex justify-between">
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button onClick={handleSend} data-testid="button-send-media">
                Send
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}