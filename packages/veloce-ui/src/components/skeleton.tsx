import { cn } from "../lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("bg-muted border-2 border-border rounded-base", className)}
      {...props}
    />
  )
}

export { Skeleton }
