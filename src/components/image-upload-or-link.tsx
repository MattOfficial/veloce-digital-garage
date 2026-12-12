"use client";

import { useState, useRef } from "react";
import {
  UploadCloud,
  Link as LinkIcon,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { ui } from "@/content/en/ui";
import { Input, Button } from "@mattofficial/veloce-ui";

interface ImageUploadOrLinkProps {
  onImageSelected: (url: string) => void;
  currentUrl?: string | null;
}

export function ImageUploadOrLink({
  onImageSelected,
  currentUrl,
}: ImageUploadOrLinkProps) {
  const [mode, setMode] = useState<"upload" | "link">("upload");
  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    currentUrl || null,
  );
  const [linkInput, setLinkInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const supabase = createClient();

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert(ui.uploads.imagePicker.invalidFile);
      return;
    }

    setIsUploading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error(ui.uploads.documents.notAuthenticated);

      const fileExt = file.name.split(".").pop();
      const filePath = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("vehicles")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("vehicles").getPublicUrl(filePath);

      setPreviewUrl(data.publicUrl);
      onImageSelected(data.publicUrl);
    } catch (error: unknown) {
      console.error("Upload failed", error);
      alert(
        ui.uploads.imagePicker.uploadFailed(
          error instanceof Error ? error.message : "Unknown error",
        ),
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (linkInput.trim()) {
      setPreviewUrl(linkInput.trim());
      onImageSelected(linkInput.trim());
    }
  };

  return (
    <div className="space-y-4">
      <div className="mx-auto flex w-full max-w-sm gap-1 rounded-base border-2 border-border bg-secondary-background p-1">
        <Button
          type="button"
          variant={mode === "upload" ? "noShadow" : "ghost"}
          className="h-8 flex-1 text-sm"
          onClick={() => setMode("upload")}
          disabled={isUploading}
        >
          <UploadCloud className="h-4 w-4 mr-2" />
          {ui.uploads.imagePicker.modes.upload}
        </Button>
        <Button
          type="button"
          variant={mode === "link" ? "noShadow" : "ghost"}
          className="h-8 flex-1 text-sm"
          onClick={() => setMode("link")}
          disabled={isUploading}
        >
          <LinkIcon className="h-4 w-4 mr-2" />
          {ui.uploads.imagePicker.modes.link}
        </Button>
      </div>

      <div className="group relative flex min-h-40 flex-col items-center justify-center overflow-hidden rounded-base border-2 border-dashed border-border bg-muted p-4 text-center transition-colors hover:bg-secondary-background">
        {previewUrl ? (
          <div className="absolute inset-0 w-full h-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={ui.uploads.imagePicker.previewAlt}
              className="w-full h-full object-cover"
            />
            <div className="absolute top-2 right-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  setPreviewUrl(null);
                  onImageSelected("");
                  setLinkInput("");
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
              >
                {ui.uploads.imagePicker.clearImage}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {mode === "upload" && (
              <div
                className="w-full h-full flex flex-col items-center justify-center space-y-3 cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="rounded-base border-2 border-border bg-main p-3 text-main-foreground shadow-shadow-sm">
                  {isUploading ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <ImageIcon className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium">
                    {ui.uploads.imagePicker.clickToUpload}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {ui.uploads.imagePicker.supportedFormats}
                  </p>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  disabled={isUploading}
                />
              </div>
            )}

            {mode === "link" && (
              <div className="w-full max-w-sm px-4">
                <p className="text-sm font-medium mb-2 text-left">
                  {ui.uploads.imagePicker.pasteImageUrl}
                </p>
                <div className="flex gap-2">
                  <Input
                    placeholder={ui.uploads.imagePicker.imageUrlPlaceholder}
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleLinkSubmit(e)}
                  />
                  <Button
                    type="button"
                    onClick={handleLinkSubmit}
                    className="shrink-0"
                  >
                    {ui.uploads.imagePicker.preview}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
