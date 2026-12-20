import type { Camera } from "lucide-react";

export type VisaAccent = "gold" | "blue" | "rose";

const visaAccentClasses: Record<VisaAccent, string> = {
  gold: "border-[#e4dccb] bg-[#f5efe2] text-[#b38f52]",
  blue: "border-[#d7dbea] bg-[#eef2f9] text-[#72809c]",
  rose: "border-[#e8d3d3] bg-[#f7eaea] text-[#a86565]",
};

const VisaTile = ({
  icon: Icon,
  code,
  title,
  subtitle,
  accent = "gold",
  wide = false,
  tone = "passport",
  badge = "Jemputan",
  onClick,
}: {
  icon: typeof Camera;
  code: string;
  title: string;
  subtitle: string;
  accent?: VisaAccent;
  wide?: boolean;
  tone?: "passport" | "kraft";
  badge?: string;
  onClick: () => void;
}) => {
  const kraft = tone === "kraft";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative overflow-hidden rounded-[14px] border border-dashed p-2.5 text-left shadow-[0_6px_16px_rgba(80,88,110,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c9a86a] hover:shadow-[0_12px_24px_rgba(80,88,110,0.12)] ${
        kraft ? "border-[#b79c72]/45 bg-[#fbf3e4]/80" : "border-[#d8c5a2]/80 bg-[#fffdf8]"
      } ${wide ? "col-span-2 flex items-center gap-3" : ""}`}
    >
      <span
        className={`absolute right-2 top-2 font-mono text-[5px] uppercase tracking-[0.12em] ${
          kraft ? "text-[#8a6a44]" : "text-[#b9a27a]"
        }`}
      >
        {code}
      </span>
      <span
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${visaAccentClasses[accent]}`}
      >
        <Icon className="h-4 w-4" />
        <span className="absolute -inset-[3px] rounded-full border border-dashed border-current opacity-25" />
      </span>
      <span className={wide ? "min-w-0 flex-1" : ""}>
        <span
          className={`block text-xs font-semibold ${
            kraft ? "text-[#4d3d2b]" : "text-[#43506a]"
          } ${wide ? "" : "mt-1.5"}`}
        >
          {title}
        </span>
        <span
          className={`mt-0.5 block font-serif text-[11px] italic leading-tight ${
            kraft ? "text-[#7f6a52]" : "text-slate-500"
          }`}
        >
          {subtitle}
        </span>
      </span>
      {wide && (
        <span className="rounded-full border border-[#c9a86a]/40 bg-[#f5efe2] px-2 py-1 font-mono text-[5.5px] uppercase tracking-[0.1em] text-[#a8895e]">
          {badge}
        </span>
      )}
    </button>
  );
};

export default VisaTile;
