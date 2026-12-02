import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { getAllDocSlugs, getDoc, docsLink } from "@/lib/docs/content";

export async function generateStaticParams() {
  return (await getAllDocSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
}) {
  const { slug } = await params;
  const doc = await getDoc(slug);
  return doc ? { title: doc.title, description: `${doc.title} — GODAN documentation` } : {};
}

export default async function DocumentationPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
}) {
  const { locale, slug } = await params;
  const doc = await getDoc(slug);
  if (!doc) notFound();

  return (
    <article>
      <div className="mb-6 text-xs font-semibold uppercase tracking-[.14em] text-blue-700">GODAN documentation</div>
      <h1 className="mb-3 text-4xl font-bold tracking-tight text-slate-950">{doc.title}</h1>
      <p className="mb-8 border-b border-slate-200 pb-7 text-sm text-slate-500">Maintained project documentation · Source: <code className="rounded bg-slate-100 px-1.5 py-0.5">docs/{doc.slug}.md</code></p>
      <div className="prose prose-slate max-w-none prose-headings:scroll-mt-24 prose-headings:font-semibold prose-a:text-blue-700 prose-a:no-underline hover:prose-a:underline prose-table:text-sm prose-th:bg-slate-50 prose-pre:rounded-xl prose-pre:border prose-pre:border-slate-800 prose-pre:bg-slate-950 prose-code:before:content-none prose-code:after:content-none prose-blockquote:border-l-blue-500 prose-blockquote:bg-blue-50/60 prose-blockquote:px-4 prose-blockquote:py-1">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeSlug]}
          components={{
            a: ({ href, children, ...props }) => {
              const destination = href ? docsLink(href, locale, doc.slug) : undefined;
              return <a href={destination} {...props}>{children}</a>;
            },
            pre: ({ children, ...props }) => <pre {...props} className="overflow-x-auto">{children}</pre>,
          }}
        >
          {doc.content}
        </ReactMarkdown>
      </div>
    </article>
  );
}
