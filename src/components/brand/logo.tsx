import Image from "next/image";

import { cn } from "@/lib/cn";

type BrandLogoProps = {
  /** `full` incluye más aire; `mark` es el recorte compacto para header. */
  variant?: "full" | "mark" | "dark";
  className?: string;
  priority?: boolean;
  /** Alto visual en px (el ancho se calcula manteniendo proporción). */
  height?: number;
};

const ASSETS = {
  full: {
    src: "/brand/logo.png",
    width: 1080,
    height: 1080,
    defaultHeight: 160,
  },
  mark: {
    src: "/brand/logo-mark.png",
    width: 946,
    height: 363,
    defaultHeight: 40,
  },
  dark: {
    src: "/brand/logo-dark.png",
    width: 1080,
    height: 1080,
    defaultHeight: 160,
  },
} as const;

export function BrandLogo({
  variant = "mark",
  className,
  priority = false,
  height,
}: BrandLogoProps) {
  const asset = ASSETS[variant];
  const renderHeight = height ?? asset.defaultHeight;
  const renderWidth = Math.round(
    (asset.width / asset.height) * renderHeight,
  );

  return (
    <Image
      src={asset.src}
      alt="Miranda Hogar"
      width={renderWidth}
      height={renderHeight}
      priority={priority}
      className={cn("h-auto w-auto object-contain", className)}
    />
  );
}
