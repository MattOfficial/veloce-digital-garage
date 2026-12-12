"use client"

import * as React from "react"
import { XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "../lib/utils"
import { Button } from "./button"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  overlayClassName,
  zIndex = "2000",
  style,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay> & {
  overlayClassName?: string
  backdropBlur?: "none" | "sm" | "md" | "lg"
  backdropOpacity?: string
  zIndex?: string
}) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn("fixed inset-0 bg-overlay", overlayClassName, className)}
      style={{ zIndex: Number(zIndex) || 2000, ...style }}
      {...props}
    />
  )
}

function DialogContent({
  className,
  contentClassName,
  children,
  showCloseButton = true,
  closeButtonClassName,
  rounded = "base",
  zIndex = "2001",
  overlayZIndex = "2000",
  overlay,
  overlayProps,
  style,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  closeButtonClassName?: string
  contentClassName?: string
  rounded?: "none" | "base" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "full"
  borderOpacity?: string
  zIndex?: string
  overlayZIndex?: string
  overlay?: React.ComponentType<React.ComponentProps<typeof DialogOverlay>>
  overlayProps?: React.ComponentProps<typeof DialogOverlay>
}) {
  const roundedClass =
    rounded === "none"
      ? "rounded-none"
      : rounded === "full"
        ? "rounded-full"
        : "rounded-base"

  const OverlayComponent = overlay || DialogOverlay

  return (
    <DialogPortal data-slot="dialog-portal">
      <OverlayComponent zIndex={overlayZIndex} {...overlayProps} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "fixed top-[50%] left-[50%] grid w-full max-w-[calc(100%-2rem)] max-h-[90vh] translate-x-[-50%] translate-y-[-50%] gap-4 overflow-y-auto border-2 border-border bg-secondary-background p-6 text-foreground shadow-shadow outline-none sm:max-w-lg",
          roundedClass,
          contentClassName,
          className
        )}
        style={{ zIndex: Number(zIndex) || 2001, ...style }}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className={cn(
              "absolute top-4 right-4 rounded-base border-2 border-transparent p-1 text-foreground cursor-pointer transition-colors hover:border-border hover:bg-main hover:text-main-foreground focus:ring-2 focus:ring-ring focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
              closeButtonClassName
            )}
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Close</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-none font-heading", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm font-base", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
