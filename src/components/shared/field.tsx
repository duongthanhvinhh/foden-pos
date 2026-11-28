"use client";

import { useId } from "react";
import { cn } from "@/core/utils";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFieldErrors } from "./form-dialog";

type Option = { value: string; label: string };

interface FieldProps {
  name: string;
  label: string;
  type?: "text" | "email" | "url" | "number" | "date" | "datetime-local" | "textarea" | "select" | "checkbox" | "color" | "password";
  defaultValue?: string | number | boolean | null;
  options?: readonly Option[];
  required?: boolean;
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number | "any";
  rows?: number;
  className?: string;
}

export function Field({ name, label, type = "text", defaultValue, options, hint, className, rows, ...rest }: FieldProps) {
  const id = useId();
  const errors = useFieldErrors()[name];
  const describedBy = errors ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const common = { id, name, "aria-invalid": errors ? true : undefined, "aria-describedby": describedBy, ...rest };

  if (type === "checkbox") {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <Input type="checkbox" defaultChecked={Boolean(defaultValue)} {...common} />
        <Label htmlFor={id}>{label}</Label>
      </div>
    );
  }

  const value = defaultValue === null || defaultValue === undefined ? undefined : String(defaultValue);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {rest.required ? <span className="text-destructive"> *</span> : null}
      </Label>
      {type === "textarea" ? (
        <Textarea defaultValue={value} rows={rows ?? 4} {...common} />
      ) : type === "select" ? (
        <Select defaultValue={value} {...common}>
          {options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      ) : (
        <Input type={type} defaultValue={value} {...common} />
      )}
      {errors ? (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {errors.join(", ")}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FieldGrid({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 }) {
  return <div className={cn("grid gap-4", cols === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3")}>{children}</div>;
}
