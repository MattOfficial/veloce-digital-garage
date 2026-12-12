import React from "react";
import { LucideIcon } from "lucide-react";

interface PageHeaderProps {
  title: string;
  description: React.ReactNode;
  icon: LucideIcon;
  children?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  icon: Icon,
  children,
  className = "",
}: PageHeaderProps) {
  return (
    <div
      className={`flex flex-col justify-between gap-4 sm:flex-row sm:items-center ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow-sm">
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-heading tracking-tight text-foreground sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-sm font-base text-muted-foreground sm:text-base">
            {description}
          </p>
        </div>
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}
