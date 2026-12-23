"use client";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CATEGORIES } from "@/domain/search/lexicon";
import { m } from "@/i18n";
import { CategoryIcon } from "./CategoryIcon";

export function CategoryGrid() {
  const [all, setAll] = useState(false);
  const list = CATEGORIES.filter((c) => all || c.main);
  return (
    <div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 md:grid-cols-4 md:gap-x-6">
        {list.map((c) => (
          <li key={c.key}>
            <Link href={`/specjalisci/${c.slug}`} className="group flex min-h-14 items-center gap-3 rounded-md border-b border-line py-3 pr-2 text-[15px] font-semibold leading-snug hover:border-accent md:text-[16px]">
              <span className="text-accent"><CategoryIcon name={c.icon} /></span>
              <span className="group-hover:text-accent">{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className="btn btn-quiet mt-5 -ml-3">
        {all ? m.home.fewerCategories : m.home.allCategories}
        <ChevronDown size={18} aria-hidden="true" className={all ? "rotate-180 transition-transform" : "transition-transform"} />
      </button>
    </div>
  );
}
