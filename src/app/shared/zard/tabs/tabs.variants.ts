import { cva, type VariantProps } from 'class-variance-authority';

export const tabContainerVariants = cva('group/tabs flex gap-2', {
  variants: {
    zOrientation: {
      horizontal: 'flex-col',
      vertical: 'flex-row',
    },
  },
  defaultVariants: {
    zOrientation: 'horizontal',
  },
});

export const tabNavVariants = cva(
  [
    'group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-1 text-muted-foreground border border-gray-200',
    'group-data-[orientation=horizontal]/tabs:h-auto group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col',
    'data-[variant=line]:rounded-none data-[variant=line]:border-0',
  ],
  {
    variants: {
      zVariant: {
        default: 'bg-muted',
        line: 'gap-1 bg-transparent',
      },
    },
    defaultVariants: {
      zVariant: 'default',
    },
  },
);

export const tabButtonVariants = cva([
  'relative inline-flex h-full flex-1 items-center justify-center gap-1.5',
  'rounded-md px-3 py-1.5 text-[15px] font-medium whitespace-nowrap',
  'transition-all cursor-pointer',
  'group-data-[orientation=vertical]/tabs:w-full group-data-[orientation=vertical]/tabs:justify-start',
  'focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
  'disabled:pointer-events-none disabled:opacity-50',
  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
]);

export type ZardTabVariants = VariantProps<typeof tabContainerVariants> & VariantProps<typeof tabNavVariants>;
