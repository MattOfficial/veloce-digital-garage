"use client";

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, AlertCircle, Loader2, Lock } from "lucide-react";
import { useUserStore } from "@/store/user-store";
import { createClient } from "@/utils/supabase/client";
import { getErrorMessage } from "@/utils/errors";
import { ui } from "@/content/en/ui";

interface DocumentUploaderProps {
    vehicleId: string;
    onUploadSuccess: (url: string, path: string) => void;
}

export function DocumentUploader({ vehicleId, onUploadSuccess }: DocumentUploaderProps) {
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { profile } = useUserStore();

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const file = acceptedFiles[0];
        if (!file) return;

        setIsUploading(true);
        setError(null);

        try {
            const supabase = createClient();
            const { data: { user } } = await supabase.auth.getUser();

            if (!user) throw new Error(ui.uploads.documents.notAuthenticated);

            // Sanitize filename
            const fileExt = file.name.split('.').pop();
            const fileName = `${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
            // Path: /userId/vehicleId/uniqueFilename
            const filePath = `${user.id}/${vehicleId}/${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from('vehicle-documents')
                .upload(filePath, file, {
                    cacheControl: '3600',
                    upsert: false
                });

            if (uploadError) throw new Error(uploadError.message);

            const { data: { publicUrl } } = supabase.storage
                .from('vehicle-documents')
                .getPublicUrl(filePath);

            onUploadSuccess(publicUrl, filePath);

        } catch (error: unknown) {
            console.error("Upload error:", error);
            setError(getErrorMessage(error, ui.uploads.documents.uploadFailed));
        } finally {
            setIsUploading(false);
        }
    }, [vehicleId, onUploadSuccess]);

    const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
        onDrop,
        accept: {
            'image/jpeg': ['.jpeg', '.jpg'],
            'image/png': ['.png'],
            'image/webp': ['.webp'],
            'application/pdf': ['.pdf']
        },
        maxFiles: 1,
        maxSize: 5242880, // 5MB
        disabled: !(profile.hasLlmKey || profile.hasOpenAiKey)
    });

    return (
        <div
            {...getRootProps()}
            className={`cursor-pointer rounded-base border-2 border-dashed border-border bg-secondary-background p-8 text-center shadow-shadow transition-colors
                ${isDragActive ? 'bg-main/20' : 'hover:bg-muted'}
                ${isDragReject ? 'border-destructive bg-destructive/15' : ''}
                ${isUploading ? 'pointer-events-none opacity-50' : ''}
            `}
        >
            <input {...getInputProps()} />

            <div className="flex flex-col items-center justify-center space-y-4">
                {!(profile.hasLlmKey || profile.hasOpenAiKey) ? (
                    <>
                        <div className="rounded-base border-2 border-border bg-rose-200 p-4 text-black shadow-shadow-sm dark:bg-rose-900 dark:text-rose-100">
                            <Lock className="h-8 w-8" />
                        </div>
                        <div>
                            <h3 className="text-lg font-heading tracking-tight">
                                {profile.hasDeepseekKey && !profile.hasLlmKey && !profile.hasOpenAiKey
                                    ? "Vision Not Supported"
                                    : ui.uploads.documents.vaultLockedTitle}
                            </h3>
                            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
                                {profile.hasDeepseekKey && !profile.hasLlmKey && !profile.hasOpenAiKey
                                    ? "DeepSeek does not currently support document analysis. Please add an OpenAI or Gemini key to use the AI Document Vault."
                                    : ui.uploads.documents.vaultLockedDescription}
                            </p>
                        </div>
                    </>
                ) : isUploading ? (
                    <>
                        <div className="rounded-base border-2 border-border bg-main p-4 text-main-foreground shadow-shadow-sm">
                            <Loader2 className="h-8 w-8 animate-spin" />
                        </div>
                        <div>
                            <h3 className="text-lg font-heading">{ui.uploads.documents.uploadingTitle}</h3>
                            <p className="mt-1 text-sm text-muted-foreground">{ui.uploads.documents.uploadingDescription}</p>
                        </div>
                    </>
                ) : (
                    <>
                        <div className={`rounded-base border-2 border-border p-4 shadow-shadow-sm ${isDragActive ? 'bg-main text-main-foreground' : 'bg-muted text-foreground'}`}>
                            <UploadCloud className="h-8 w-8" />
                        </div>
                        <div>
                            <h3 className="text-lg font-heading tracking-tight">
                                {isDragActive ? ui.uploads.documents.dropToUpload : ui.uploads.documents.uploadInvoice}
                            </h3>
                            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
                                {ui.uploads.documents.uploadDescription}
                            </p>
                        </div>
                    </>
                )}
            </div>

            {error && (
                <div className="mt-4 flex items-start rounded-base border-2 border-border bg-destructive/15 p-3 text-left text-sm font-heading text-destructive">
                    <AlertCircle className="mr-2 mt-0.5 h-4 w-4 shrink-0" />
                    <p>{error}</p>
                </div>
            )}
        </div>
    );
}
