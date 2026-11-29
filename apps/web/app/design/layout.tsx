import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { designPagesEnabled } from "@/lib/server/design-pages";

/** 시안 페이지 묶음: 운영에서는 ENABLE_DESIGN_PAGES=1이 아니면 404. */
export default function DesignLayout({ children }: { children: ReactNode }) {
  if (!designPagesEnabled()) notFound();
  return children;
}
