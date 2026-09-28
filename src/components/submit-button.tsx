"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button
      {...props}
      disabled={pending || props.disabled}
      className={`${props.className ?? ""} ${pending ? "opacity-50" : ""}`}
    />
  );
}
