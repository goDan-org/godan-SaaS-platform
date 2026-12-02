import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DocsShell } from "@/components/docs/docs-shell";
import { getDocsNavigation } from "@/lib/docs/content";

export const metadata: Metadata = {
  title: "Documentation",
  description: "Product, setup, architecture, API and operations documentation for GODAN.",
  robots: { index: true, follow: true },
};

export default async function DocumentationLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const groups = await getDocsNavigation();
  return <DocsShell locale={locale} groups={groups}>{children}</DocsShell>;
}
