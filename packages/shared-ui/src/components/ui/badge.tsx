import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-(--color-accent) text-white",
        secondary:
          "border-transparent bg-(--color-surface2) text-(--color-muted)",
        outline: "border-(--color-border) text-(--color-text)",
        success:
          "border-transparent bg-(--color-success)/20 text-(--color-success)",
        warning:
          "border-transparent bg-(--color-warning)/20 text-(--color-warning)",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
