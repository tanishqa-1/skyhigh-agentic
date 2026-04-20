import React from "react";

export const ProductSelector = ({
  products = [],
  components = [],
  selectedProduct,
  selectedComponent,
  onSelectProduct,
  onSelectComponent,
}) => {
  return (
    <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-sm flex gap-2">
      <div className="flex-1 min-w-[140px]">
        <label className="block text-[11px] text-slate-500 mb-1">Product</label>
        <select
          className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
          value={selectedProduct || ""}
          onChange={(e) => onSelectProduct?.(e.target.value || null)}
        >
          <option value="">Select product</option>
          {products.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>
      <div className="flex-1 min-w-[140px]">
        <label className="block text-[11px] text-slate-500 mb-1">
          Component
        </label>
        <select
          className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
          value={selectedComponent || ""}
          onChange={(e) => onSelectComponent?.(e.target.value || null)}
          disabled={!selectedProduct}
        >
          <option value="">Select component</option>
          {components.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
