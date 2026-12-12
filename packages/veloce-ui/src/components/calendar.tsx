"use client";

import * as React from "react";
import { DayPicker } from "react-day-picker";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { cn } from "../lib/utils";

function Calendar({
  className,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      className={cn(
        "rounded-base border-2 border-border bg-secondary-background p-3 text-foreground",
        className,
      )}
      classNames={{
        months: "flex flex-col sm:flex-row gap-4",
        month_caption:
          "relative flex items-center justify-center h-9 font-heading text-sm",
        nav: "absolute top-0 inset-x-0 flex justify-between",
        button_previous:
          "h-8 w-8 p-0 flex items-center justify-center rounded-base border-2 border-border bg-secondary-background hover:bg-main hover:text-main-foreground cursor-pointer",
        button_next:
          "h-8 w-8 p-0 flex items-center justify-center rounded-base border-2 border-border bg-secondary-background hover:bg-main hover:text-main-foreground cursor-pointer",
        weekdays: "flex w-full",
        weekday:
          "flex-1 text-muted-foreground text-xs font-heading h-8 flex items-center justify-center",
        week: "flex w-full mt-2",
        day: "h-9 w-9 p-0 text-center text-sm",
        day_button:
          "h-9 w-9 p-0 rounded-base border-2 border-transparent hover:border-border hover:bg-main hover:text-main-foreground flex items-center justify-center font-base cursor-pointer",
        selected:
          "bg-main text-main-foreground border-2 border-border rounded-base font-heading",
        today:
          "bg-muted text-foreground border-2 border-border rounded-base font-heading",
        outside: "text-muted-foreground opacity-50",
        disabled: "text-muted-foreground opacity-50",
      }}
      components={{
        Chevron: ({ orientation }) => {
          if (orientation === "left") {
            return <ChevronLeftIcon className="h-4 w-4" />;
          }
          return <ChevronRightIcon className="h-4 w-4" />;
        },
      }}
      {...props}
    />
  );
}

export { Calendar };
