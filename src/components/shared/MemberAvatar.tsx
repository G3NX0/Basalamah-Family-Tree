"use client";

import { useEffect, useState } from "react";
import { getInitials } from "@/lib/utils/date-format";

interface MemberAvatarProps {
  fullName: string;
  photoUrl: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { px: 30, cls: "w-[30px] h-[30px] text-[13px]" },
  md: { px: 46, cls: "w-[46px] h-[46px] text-[15px]" },
  lg: { px: 68, cls: "w-[68px] h-[68px] text-[22px]" },
} as const;

export function MemberAvatar({
  fullName,
  photoUrl,
  size = "md",
  className = "",
}: MemberAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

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
        decoding="async"
        onError={() => setFailed(true)}
        className={`${spec.cls} rounded-full object-cover object-top border border-font/12 shrink-0 bg-surface-subtle ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`Avatar inisial ${fullName}`}
      className={`${spec.cls} rounded-full bg-surface-subtle border border-font/14 monogram-seal flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <span className="font-display-editorial font-medium tracking-[0.01em] text-on-surface-muted leading-none">
        {getInitials(fullName)}
      </span>
    </div>
  );
}
