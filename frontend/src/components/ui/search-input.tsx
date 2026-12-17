import { forwardRef } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const SearchInput = forwardRef<
  HTMLInputElement,
  {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    inputClassName?: string;
    endAdornment?: React.ReactNode;
    onFocus?: () => void;
    onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  }
>(function SearchInput({ value, onChange, placeholder = "Search", className, inputClassName, endAdornment, onFocus, onKeyDown }, ref) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
      <Input
        ref={ref}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn("pl-8", endAdornment ? "pr-12" : null, inputClassName)}
      />
      {endAdornment ? <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">{endAdornment}</span> : null}
    </div>
  );
});
