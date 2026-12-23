import { brand } from "@/config";
import { BrandLogo } from "./brand/BrandLogo";
import { ToggleMark } from "./brand/ToggleMark";

/** Sam znak (przełącznik z konturem człowieka) — favicon, ikona aplikacji, małe miejsca. */
export function LogoMark({ size = 26 }: { size?: number }) {
  return <ToggleMark variant={brand.logoVariant} height={size * 0.86} />;
}

export function Logo({ size = 26, intro = false, theme = "light" }: { size?: number; intro?: boolean; theme?: "light" | "dark" }) {
  return <BrandLogo variant={brand.logoVariant} size={size} intro={intro} theme={theme} />;
}
