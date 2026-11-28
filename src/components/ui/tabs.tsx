"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as React from "react";
import { cn } from "@/core/utils";

export const Tabs = TabsPrimitive.Root;

export function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn("inline-flex h-9 max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-secondary p-1", className)} {...props} />;
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "inline-flex h-7 items-center rounded-md px-3 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm",
        className,
      )}
      {...props}
    />
  );
}
export function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn("mt-4 focus-visible:outline-none", className)} {...props} />;
}

/**
 * Tabs that remember the selected tab for the browser session, so a reload
 * returns to the same tab.
 */
export function PersistentTabs({
  storageKey,
  defaultValue,
  ...props
}: Omit<React.ComponentProps<typeof TabsPrimitive.Root>, "value" | "onValueChange"> & { storageKey: string; defaultValue: string }) {
  const key = `tabs:${storageKey}`;
  const [value, setValue] = React.useState(defaultValue);
  React.useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(key);
      // Restored after hydration on purpose (sessionStorage is client-only), so SSR markup matches.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setValue(saved);
    } catch {
      // storage unavailable: keep the default tab
    }
  }, [key]);
  return (
    <TabsPrimitive.Root
      value={value}
      onValueChange={(next) => {
        setValue(next);
        try {
          window.sessionStorage.setItem(key, next);
        } catch {
          // ignore
        }
      }}
      {...props}
    />
  );
}
