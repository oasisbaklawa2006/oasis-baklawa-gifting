import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium cursor-pointer transition-[background-color,color,border-color,filter] duration-300 ease-[cubic-bezier(0.22,0.61,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-55 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "btn-gold rounded-full shadow-[0_8px_20px_-10px_rgb(122_90_23/0.55)]",
        destructive:
          "rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "btn-glass rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]",
        secondary: "btn-glass rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]",
        ghost: "rounded-full hover:bg-premium hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        /** Brand: quiet luxury outline with gold hairline. */
        gold: "btn-glass rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]",
        /** Brand: solid espresso for editorial surfaces. */
        espresso: "rounded-full bg-espresso text-background hover:bg-truffle",
      },
      size: {
        default: "h-12 px-5 py-2",
        sm: "btn-sm h-[2.625rem] px-3.5 text-xs",
        lg: "h-12 px-8 text-[0.9375rem]",
        icon: "h-11 w-11 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
