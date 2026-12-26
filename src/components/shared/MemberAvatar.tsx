"use client";

import { useState } from "react";
import { getInitials } from "@/lib/utils/date-format";

interface MemberAvatarProps {
  fullName: string;
  photoUrl: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { px: 28, cls: "w-7 h-7 text-[13px]" },
  md: { px: 48, cls: "w-12 h-12 text-[16px]" },
  lg: { px: 64, cls: "w-16 h-16 text-[20px]" },
} as const;

export function MemberAvatar({
  fullName,
  photoUrl,
  size = "md",
  className = "",
}: MemberAvatarProps) {
  const [failed, setFailed] = useState(false);
  const spec = SIZE_MAP[size];
  const showImage = Boolean(photoUrl && !failed);

  if (showImage) {
    return (
      <img
        src={photoUrl!}
        alt={fullName}
        width={spec.px}
        height={spec.px}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${spec.cls} rounded-full object-cover border border-font/16 shrink-0 bg-surface-subtle ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`Avatar inisial ${fullName}`}
      className={`${spec.cls} rounded-full bg-surface-subtle border border-font/16 flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <span className="font-display-editorial font-medium text-on-surface-muted leading-none">
        {getInitials(fullName)}
      </span>
    </div>
  );
}
