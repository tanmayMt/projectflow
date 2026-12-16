import * as React from "react";
import { Input } from "@/components/ui/input";

export const DatePicker = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">>(
  ({ className, ...props }, ref) => <Input ref={ref} type="date" className={className} {...props} />,
);
DatePicker.displayName = "DatePicker";
