import { timeAgo, type WishRow } from "@/lib/photoUpload";

const WishPostcard = ({ wish }: { wish: WishRow }) => (
  <article className="rounded-[14px] border border-[#b79c72]/35 bg-[#fffdf8]/85 p-3 shadow-[0_8px_18px_rgba(80,60,35,0.06)]">
    <div className="flex items-start justify-between gap-2 border-b border-dashed border-[#c9a86a]/30 pb-2">
      <p className="truncate font-display text-sm text-[#4d3d2b]">{wish.name || "Tetamu"}</p>
      <p className="shrink-0 font-mono text-[6px] uppercase tracking-[0.1em] text-[#a8895e]">
        {timeAgo(wish.created_at)}
      </p>
    </div>
    <p className="mt-2 whitespace-pre-wrap break-words font-serif text-[13px] italic leading-relaxed text-[#6d5a43]">
      “{wish.message}”
    </p>
    <div className="mt-2 flex justify-between border-t border-dashed border-[#c9a86a]/25 pt-1 font-mono text-[5px] uppercase tracking-[0.1em] text-[#a8895e]">
      <span>Postcard</span>
      <span>AA241226</span>
    </div>
  </article>
);

export default WishPostcard;
