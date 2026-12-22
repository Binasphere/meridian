"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A password field with a show/hide eye. Takes the same props as `<input>`;
 * `className` styles the input itself, and room for the button is added on the
 * right. Used wherever a password is typed outside the main sign-in screens
 * (which carry their own).
 */
export function PasswordInput({
  className,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [reveal, setReveal] = useState(false);

  return (
    <div className="relative">
      <input
        {...props}
        type={reveal ? "text" : "password"}
        className={cn(className, "pr-10")}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setReveal((v) => !v)}
        aria-label={reveal ? "Hide password" : "Show password"}
        aria-pressed={reveal}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center text-[#8b93ab] transition-colors hover:text-[#454c60]"
      >
        {reveal ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
