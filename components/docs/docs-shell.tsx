"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { BookOpen, ChevronRight, Search } from "lucide-react";
import type { DocsNavGroup } from "@/lib/docs/content";

export function DocsShell({
  locale,
  groups,
  children,
}: {
  locale: string;
  groups: DocsNavGroup[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return groups;
    return groups.map((group) => ({
      ...group,
      items: group.items.filter((item) => `${item.title} ${item.slug}`.toLowerCase().includes(term)),
    })).filter((group) => group.items.length);
  }, [groups, query]);

  return (
    <div className="min-h-screen bg-[#fbfcfe] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 lg:px-8">
          <Link href={`/${locale}/docs`} className="flex items-center gap-3 font-semibold tracking-tight">
            <span className="flex size-9 items-center justify-center rounded-xl bg-slate-950 text-white"><BookOpen size={18}/></span>
            <span className="text-lg">GODAN <span className="font-normal text-slate-500">Documentation</span></span>
          </Link>
          <div className="hidden items-center gap-5 text-sm text-slate-500 sm:flex">
            <span>Product & developer guides</span>
            <a href="https://github.com/godanke/godan-SaaS-platform" target="_blank" rel="noreferrer" className="font-medium text-slate-700 hover:text-blue-700">GitHub repository ↗</a>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="border-b border-slate-200 bg-white px-5 py-6 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-6">
          <label className="relative mb-7 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter documentation pages..." className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"/>
          </label>
          <nav aria-label="Documentation navigation" className="grid grid-cols-2 gap-x-5 gap-y-6 lg:block lg:space-y-7">
            {filtered.map((group) => (
              <section key={group.title}>
                <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[.13em] text-slate-400">{group.title}</h2>
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const href = `/${locale}/docs/${item.slug}`;
                    const active = pathname === href;
                    return <li key={item.slug}><Link href={href} className={`flex items-center justify-between rounded-lg px-3 py-2 text-[13px] transition ${active ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}>{item.title}{active && <ChevronRight size={14}/>}</Link></li>;
                  })}
                </ul>
              </section>
            ))}
            {!filtered.length && <p className="col-span-2 text-sm text-slate-500">No pages match “{query}”.</p>}
          </nav>
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-800">Documentation source</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">Pages are rendered from the Markdown files maintained in this repository.</p>
          </div>
        </aside>

        <main className="min-w-0 px-5 py-9 sm:px-8 lg:px-14 lg:py-12">
          <div className="mx-auto max-w-4xl">{children}</div>
          <footer className="mx-auto mt-16 max-w-4xl border-t border-slate-200 pt-6 text-xs text-slate-400">GODAN Documentation · Built from the project’s maintained docs</footer>
        </main>
      </div>
    </div>
  );
}
