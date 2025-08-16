import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Upload, X, Camera } from "lucide-react";
import { User } from "@shared/schema";

interface ProfilePictureUploadProps {
  onClose: () => void;
  onUpload: (file: File) => void;
  isUploading: boolean;
  currentUser: User | undefined;
}

export function ProfilePictureUpload({ 
  onClose, 
  onUpload, 
  isUploading, 
  currentUser 
}: ProfilePictureUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        alert("File size must be less than 5MB");
        return;
      }

      if (!file.type.startsWith('image/')) {
        alert("Only image files are allowed");
        return;
      }

      setSelectedFile(file);
      
      // Create preview URL
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const handleUpload = () => {
    if (selectedFile) {
      onUpload(selectedFile);
    }
  };

  const resetSelection = () => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    resetSelection();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-sm mx-4">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold">Update Profile Picture</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClose}
            className="text-gray-500 hover:text-gray-700"
            data-testid="button-close-profile-upload"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="text-center mb-6">
          <Avatar className="w-32 h-32 mx-auto mb-4">
            {previewUrl ? (
              <img 
                src={previewUrl} 
                alt="Preview"
                className="w-full h-full object-cover rounded-full"
                data-testid="img-profile-preview"
              />
            ) : currentUser?.profilePictureUrl ? (
              <img 
                src={currentUser.profilePictureUrl} 
                alt={currentUser.username}
                className="w-full h-full object-cover rounded-full"
                data-testid="img-current-profile"
              />
            ) : (
              <AvatarFallback className="bg-ios-blue text-white text-4xl">
                {currentUser?.username.slice(0, 2).toUpperCase() || "U"}
              </AvatarFallback>
            )}
          </Avatar>

          {!selectedFile && (
            <p className="text-sm text-gray-500 mb-4">
              Current profile picture
            </p>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
          data-testid="input-profile-file"
        />

        <div className="space-y-3">
          {!selectedFile ? (
            <Button
              onClick={() => fileInputRef.current?.click()}
              className="w-full bg-ios-blue hover:bg-blue-600 text-white"
              data-testid="button-select-image"
            >
              <Camera className="w-5 h-5 mr-2" />
              Choose New Picture
            </Button>
          ) : (
            <div className="space-y-3">
              <Button
                onClick={handleUpload}
                disabled={isUploading}
                className="w-full bg-green-500 hover:bg-green-600 text-white"
                data-testid="button-upload-profile"
              >
                {isUploading ? (
                  <>
                    <div className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5 mr-2" />
                    Upload Picture
                  </>
                )}
              </Button>
              
              <Button
                onClick={resetSelection}
                variant="outline"
                className="w-full"
                data-testid="button-cancel-selection"
              >
                Choose Different Picture
              </Button>
            </div>
          )}
        </div>

        <p className="text-xs text-gray-500 text-center mt-4">
          Supported formats: JPG, PNG. Max size: 5MB
        </p>
      </div>
    </div>
  );
}

export default ProfilePictureUpload;