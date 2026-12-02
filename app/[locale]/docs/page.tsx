import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { docsLink } from "@/lib/docs/content";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const metadata = {
  title: "Documentation",
  description: "Browse GODAN setup guides, technical references, feature documentation and operations manuals.",
};

export default async function DocsIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const index = await readFile(path.join(process.cwd(), "docs/README.md"), "utf8");

  return (
    <article>
      <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">GODAN · Documentation</div>
      <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">Build, understand and operate GODAN.</h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">A practical reference for getting the platform running, understanding its architecture, integrating its APIs and operating its features.</p>
      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {[["Start here","Install, configure and run the project.","GETTING_STARTED"],["Understand the system","Architecture, database and authentication.","PROJECT_OVERVIEW"],["Build with GODAN","API routes, integrations and development workflows.","API_REFERENCE"]].map(([title,description,slug]) => (
          <Link key={slug} href={`/${locale}/docs/${slug}`} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
            <span className="text-sm font-semibold text-slate-900">{title}</span>
            <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
            <span className="mt-4 inline-block text-xs font-semibold text-blue-700">Read guide →</span>
          </Link>
        ))}
      </div>
      <div className="prose prose-slate mt-12 max-w-none prose-headings:scroll-mt-24 prose-headings:font-semibold prose-a:text-blue-700 prose-a:no-underline hover:prose-a:underline prose-table:text-sm prose-th:bg-slate-50 prose-pre:rounded-xl prose-pre:border prose-pre:border-slate-800 prose-pre:bg-slate-950 prose-code:before:content-none prose-code:after:content-none">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ href, children, ...props }) => <a href={href ? docsLink(href, locale) : undefined} {...props}>{children}</a> }}>{index}</ReactMarkdown>
      </div>
    </article>
  );
}
