"use client";

import { useState, useTransition, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { extractDataFromInvoice } from "@/app/actions/ocr";
import { CheckCircle2, FileText } from "lucide-react";
import type { OcrExtractedData, OcrLineItem } from "@/types/ai";
import { getErrorMessage } from "@/utils/errors";
import { ui } from "@/content/en/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Button,
  Label,
  Input,
} from "@mattofficial/veloce-ui";

interface OcrReviewModalProps {
  vehicleId: string;
  fileUrl: string | null;
  filePath: string | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function OcrReviewModal({
  vehicleId,
  fileUrl,
  filePath,
  isOpen,
  onClose,
  onSuccess,
}: OcrReviewModalProps) {
  const [isPending, startTransition] = useTransition();
  const [ocrData, setOcrData] = useState<OcrExtractedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [completedKey, setCompletedKey] = useState<string | null>(null);
  const targetKey = isOpen && fileUrl ? `${fileUrl}::${filePath ?? ""}` : null;
  const isProcessing = Boolean(targetKey && completedKey !== targetKey);

  const handleClose = () => {
    setOcrData(null);
    setError(null);
    setCompletedKey(null);
    onClose();
  };

  const updateOcrField = <K extends keyof OcrExtractedData>(
    field: K,
    value: OcrExtractedData[K],
  ) => {
    setOcrData((currentData) =>
      currentData ? { ...currentData, [field]: value } : currentData,
    );
  };

  const updateLineItem = (
    index: number,
    field: keyof OcrLineItem,
    value: OcrLineItem["service"] | OcrLineItem["cost"],
  ) => {
    setOcrData((currentData) => {
      if (!currentData) {
        return currentData;
      }

      const nextLineItems = currentData.line_items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      );

      return {
        ...currentData,
        line_items: nextLineItems,
      };
    });
  };

  // Auto-run processing when modal opens if this target has not completed yet
  useEffect(() => {
    if (!targetKey || !fileUrl || completedKey === targetKey) {
      return;
    }

    let cancelled = false;
    extractDataFromInvoice(fileUrl, filePath)
      .then((data) => {
        if (cancelled) return;
        setOcrData(data);
        setError(null);
        setCompletedKey(targetKey);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(getErrorMessage(err, ui.maintenance.ocr.failedAnalyze));
        setCompletedKey(targetKey);
      });

    return () => {
      cancelled = true;
    };
  }, [completedKey, filePath, fileUrl, targetKey]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ocrData) return;

    setError(null);
    startTransition(async () => {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) throw new Error(ui.maintenance.ocr.notAuthenticated);

        // For simplicity, we create one maintenance log for the primary provider
        // and append line items to the notes section. In a full production app,
        // we'd probably create multiple rows or a dedicated line_items table.

        const lineItemsText = ocrData.line_items
          .map((lineItem) => `- ${lineItem.service}: $${lineItem.cost}`)
          .join("\n");
        const notes = `${ui.maintenance.ocr.autoExtractedFromReceipt}\n\n${ui.maintenance.ocr.lineItemsTitle}\n${lineItemsText}`;

        const maintenanceEntry = {
          vehicle_id: vehicleId,
          user_id: session.user.id,
          date: ocrData.date || new Date().toISOString().split("T")[0],
          service_type: ocrData.provider
            ? ui.maintenance.ocr.serviceAt(ocrData.provider)
            : ui.maintenance.ocr.generalMaintenance,
          cost: Number.parseFloat(String(ocrData.total_cost)) || 0,
          notes: notes,
          receipt_url: filePath, // Link back to the storage path
        };

        const { error: insertError } = await supabase
          .from("maintenance_logs")
          .insert(maintenanceEntry);
        if (insertError) throw insertError;

        // Also record the document in our new documents table
        if (filePath) {
          const docName =
            filePath.split("/").pop() || ui.maintenance.ocr.defaultDocumentName;
          await supabase.from("documents").insert({
            vehicle_id: vehicleId,
            file_path: filePath,
            file_name: docName,
          });
        }

        onSuccess();
        handleClose();
      } catch (error: unknown) {
        setError(getErrorMessage(error, ui.maintenance.ocr.failedSave));
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open: boolean) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <FileText className="h-5 w-5 mr-2 text-primary" />
            {ui.maintenance.ocr.title}
          </DialogTitle>
          <DialogDescription>
            {ui.maintenance.ocr.description}
          </DialogDescription>
        </DialogHeader>

        {isProcessing ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow-sm">
              <FileText className="h-7 w-7" />
            </div>
            <div>
              <p className="font-heading text-foreground">
                {ui.maintenance.ocr.processingTitle}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {ui.maintenance.ocr.processingDescription}
              </p>
            </div>
          </div>
        ) : error ? (
          <div className="py-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-base border-2 border-border bg-rose-300 text-black flex items-center justify-center font-heading text-lg shadow-shadow-sm mb-4">
              !
            </div>
            <p className="font-heading text-destructive">{error}</p>
            <Button
              onClick={handleClose}
              variant="outline"
            >
              {ui.maintenance.ocr.cancel}
            </Button>
          </div>
        ) : ocrData ? (
          <form onSubmit={handleSave} className="space-y-6 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label className="text-xs text-muted-foreground uppercase">
                  {ui.maintenance.ocr.provider}
                </Label>
                <Input
                  defaultValue={ocrData.provider || ""}
                  onChange={(e) => updateOcrField("provider", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground uppercase">
                  {ui.maintenance.ocr.date}
                </Label>
                <Input
                  type="date"
                  defaultValue={ocrData.date || ""}
                  onChange={(e) => updateOcrField("date", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground uppercase">
                  {ui.maintenance.ocr.totalCost}
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-muted-foreground">
                    $
                  </span>
                  <Input
                    type="number"
                    step="0.01"
                    defaultValue={ocrData.total_cost || ""}
                    onChange={(e) =>
                      updateOcrField("total_cost", e.target.value)
                    }
                    className="pl-8 font-heading text-emerald-600 dark:text-emerald-400"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t-2 border-border">
              <Label className="text-xs text-muted-foreground uppercase flex items-center justify-between">
                {ui.maintenance.ocr.extractedLineItems}
                <span className="text-[10px] rounded-base border-2 border-border bg-main text-main-foreground px-2 py-0.5 font-heading">
                  {ocrData.line_items?.length || 0}{" "}
                  {ui.maintenance.ocr.foundSuffix}
                </span>
              </Label>

              <div className="space-y-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                {ocrData.line_items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex gap-2 items-center bg-muted p-2 rounded-base border-2 border-border"
                  >
                    <Input
                      value={item.service}
                      onChange={(e) =>
                        updateLineItem(idx, "service", e.target.value)
                      }
                      className="h-8 text-sm border-transparent bg-transparent shadow-none focus-visible:ring-1"
                    />
                    <div className="relative w-24 shrink-0">
                      <span className="absolute left-2 top-1.5 text-xs text-muted-foreground">
                        $
                      </span>
                      <Input
                        type="number"
                        value={item.cost}
                        onChange={(e) =>
                          updateLineItem(idx, "cost", e.target.value)
                        }
                        className="h-8 pl-6 text-sm bg-background text-right"
                      />
                    </div>
                  </div>
                ))}
                {(!ocrData.line_items || ocrData.line_items.length === 0) && (
                  <p className="text-sm text-muted-foreground italic text-center py-4">
                    {ui.maintenance.ocr.noLineItems}
                  </p>
                )}
              </div>
            </div>

            <DialogFooter className="pt-4 border-t-2 border-border flex sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isPending}
              >
                {ui.common.actions.discard}
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="min-w-[120px]"
              >
                {isPending ? (
                  ui.common.actions.saving
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />{" "}
                    {ui.maintenance.ocr.verifyAndSave}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
