"use client";

import { useState, useTransition } from "react";
import {
  createCategoryAction,
  toggleCategoryActiveAction,
  deleteCategoryAction,
} from "@/actions/admin.actions";
import { Tags, Plus, Power, Trash2, Loader2 } from "lucide-react";

type CategoryItem = {
  id: string;
  name: string;
  isActive: boolean;
  productCount: number;
};

export default function CategoryManagementClient({
  categories,
}: {
  categories: CategoryItem[];
}) {
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await createCategoryAction(name);
      if (res?.error) {
        setMsg({ type: "err", text: res.error });
      } else {
        setName("");
        setMsg({ type: "ok", text: "Category added" });
      }
    });
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Product Categories
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Add and manage categories available to user accounts
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 flex flex-col sm:flex-row gap-3 animate-fade-up delay-75"
      >
        <input
          type="text"
          required
          placeholder="New category name (e.g. Skincare, Lip Tint, Serum)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1 px-4 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
        />
        <button
          type="submit"
          disabled={isPending}
          className="px-5 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white text-sm font-semibold rounded-2xl inline-flex items-center justify-center gap-2 shrink-0"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          <span>Add Category</span>
        </button>
      </form>

      {msg && (
        <div
          className={`text-sm font-medium px-4 py-3 rounded-2xl ${
            msg.type === "ok"
              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40"
              : "bg-rose-500/15 text-rose-300 border border-rose-500/40"
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="space-y-2.5 animate-fade-up delay-150">
        {categories.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center space-y-2">
            <Tags className="w-7 h-7 text-slate-500 mx-auto" />
            <p className="text-sm text-slate-400">
              No categories added yet. Create your first category above.
            </p>
          </div>
        ) : (
          categories.map((cat) => (
            <div
              key={cat.id}
              className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-bold text-sm text-white">{cat.name}</span>
                <span className="font-mono text-xs text-slate-400">
                  ({cat.productCount} products)
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    cat.isActive
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                      : "bg-slate-500/15 text-slate-400 border-slate-500/35"
                  }`}
                >
                  {cat.isActive ? "Active" : "Hidden"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      await toggleCategoryActiveAction(cat.id);
                    })
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] inline-flex items-center gap-1.5"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{cat.isActive ? "Hide" : "Enable"}</span>
                </button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    if (!confirm(`Delete category "${cat.name}"?`)) return;
                    startTransition(async () => {
                      await deleteCategoryAction(cat.id);
                    });
                  }}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}