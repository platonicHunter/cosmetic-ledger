"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createCategoryAction,
  toggleCategoryActiveAction,
  deleteCategoryAction,
} from "@/actions/admin.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Tags, Plus, Power, Trash2, AlertTriangle } from "lucide-react";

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
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (isPending || !name.trim()) return;
    startTransition(async () => {
      try {
        const res = await createCategoryAction(name);
        if (res?.error) {
          toast.error(res.error);
        } else {
          setName("");
          toast.success("Category added");
        }
      } catch {
        toast.error("Failed to add category");
      }
    });
  }

  function handleToggle(cat: CategoryItem) {
    if (isPending) return;
    startTransition(async () => {
      try {
        const res = await toggleCategoryActiveAction(cat.id);
        if (res?.error) {
          toast.error(res.error);
        } else {
          toast.success(
            cat.isActive
              ? `Hidden "${cat.name}"`
              : `Enabled "${cat.name}"`,
          );
        }
      } catch {
        toast.error("Failed to update category status");
      }
    });
  }

  function handleDeleteClick(cat: CategoryItem) {
    if (cat.productCount > 0) {
      toast.error(
        `"${cat.name}" ထဲတွင် ပစ္စည်း ${cat.productCount} မျိုး ရှိနေသောကြောင့် ဖျက်၍မရပါ — Hide လုပ်ထားနိုင်ပါသည်`,
      );
      return;
    }
    setDeleteTarget(cat);
  }

  function handleConfirmDelete() {
    if (!deleteTarget || isPending) return;
    startTransition(async () => {
      try {
        const res = await deleteCategoryAction(deleteTarget.id);
        if (res?.error) {
          toast.error(res.error);
        } else {
          toast.success(`Deleted category "${deleteTarget.name}"`);
          setDeleteTarget(null);
        }
      } catch {
        toast.error("Failed to delete category");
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
          Add and manage global categories available to shop accounts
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
        <SubmitButton
          fullWidth={false}
          loading={isPending}
          loadingText="ထည့်သွင်းနေပါသည်..."
          className="py-2.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </SubmitButton>
      </form>

      <div className="space-y-2.5 animate-fade-up delay-150">
        {categories.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center space-y-2">
            <Tags className="w-7 h-7 text-slate-500 mx-auto" />
            <p className="text-sm text-slate-400">
              No categories added yet. Create your first category above.
            </p>
          </div>
        ) : (
          categories.map((cat) => {
            const hasProducts = cat.productCount > 0;
            return (
              <div
                key={cat.id}
                className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-bold text-sm text-white">
                    {cat.name}
                  </span>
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
                    onClick={() => handleToggle(cat)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] inline-flex items-center gap-1.5"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{cat.isActive ? "Hide" : "Enable"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDeleteClick(cat)}
                    title={
                      hasProducts
                        ? "Cannot delete: products exist in this category (use Hide instead)"
                        : "Delete category"
                    }
                    aria-label={`Delete ${cat.name}`}
                    className={`p-2 rounded-xl transition-colors ${
                      hasProducts
                        ? "text-slate-600 hover:text-amber-300 hover:bg-amber-500/10"
                        : "text-slate-400 hover:text-rose-400 hover:bg-rose-500/15"
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Delete Confirmation Drawer */}
      <BottomDrawer
        open={Boolean(deleteTarget)}
        onClose={() => !isPending && setDeleteTarget(null)}
        title={
          deleteTarget ? `Category ဖျက်ရန် — ${deleteTarget.name}` : ""
        }
        subtitle="ချိတ်ဆက်ထားသော ပစ္စည်းမရှိသည့် Global Category ကို အပြီးဖျက်မည်"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p>
                <strong className="text-white">
                  &ldquo;{deleteTarget.name}&rdquo;
                </strong>{" "}
                ကို ဖျက်သိမ်းရန် သေချာပါသလား? ဖျက်ပြီးပါက ဆိုင်အားလုံးတွင်
                ပြန်လည်မြင်ရတော့မည် မဟုတ်ပါ။
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setDeleteTarget(null)}
                className="py-2.5 px-4 rounded-2xl bg-[#0E111B] hover:bg-[#1E2438] text-xs sm:text-sm font-semibold text-slate-300 border border-[#2B324B] transition-all"
              >
                မဖျက်တော့ပါ
              </button>

              <SubmitButton
                type="button"
                variant="danger"
                loading={isPending}
                loadingText="ဖျက်သိမ်းနေပါသည်..."
                onClick={handleConfirmDelete}
              >
                <Trash2 className="w-4 h-4" />
                <span>အတည်ပြု ဖျက်မည်</span>
              </SubmitButton>
            </div>
          </div>
        )}
      </BottomDrawer>
    </div>
  );
}