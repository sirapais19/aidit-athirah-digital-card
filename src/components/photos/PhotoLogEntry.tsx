import { Heart } from "lucide-react";
import { timeAgo, type GuestPhoto } from "@/lib/photoUpload";

const PhotoLogEntry = ({
  photo,
  index,
  onOpen,
  onToggleLike,
}: {
  photo: GuestPhoto;
  index: number;
  onOpen: (photo: GuestPhoto) => void;
  onToggleLike: (id: string) => void;
}) => (
  <div
    className={`group relative rounded-[14px] border border-[#b79c72]/35 bg-[#fffdf8]/85 p-1.5 shadow-[0_10px_20px_rgba(80,60,35,0.08)] transition-transform duration-300 hover:-translate-y-0.5 hover:rotate-0 ${
      index % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.6deg]"
    }`}
  >
    <button type="button" onClick={() => onOpen(photo)} className="block w-full text-left">
      <div className="relative overflow-hidden rounded-[9px] border border-[#b79c72]/25 bg-[#e8dcc7] p-1">
        <img
          src={photo.image_url}
          alt={`Gambar daripada ${photo.guest_name || "tetamu"}`}
          loading="lazy"
          className="aspect-[4/5] w-full rounded-[6px] object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <span className="absolute left-2 top-2 rounded-sm border border-[#b79c72]/40 bg-[#f7f0e2]/90 px-1.5 py-0.5 font-mono text-[5px] uppercase tracking-[0.12em] text-[#8a6a44]">
          Entry {String(index + 1).padStart(2, "0")}
        </span>
      </div>
      <div className="flex items-end justify-between gap-2 px-1 pt-2">
        <div className="min-w-0">
          <p className="truncate font-display text-sm text-[#4d3d2b]">
            {photo.guest_name || "Tetamu"}
          </p>
          <p className="mt-0.5 font-mono text-[6px] uppercase tracking-[0.1em] text-[#a8895e]">
            {timeAgo(photo.created_at)}
          </p>
        </div>
        <span className="shrink-0 font-mono text-[5px] uppercase tracking-[0.08em] text-[#a8895e]">
          24.12.26
        </span>
      </div>
    </button>

    <button
      type="button"
      onClick={() => onToggleLike(photo.id)}
      aria-pressed={photo.liked}
      aria-label={`Like gambar ${photo.guest_name || "tetamu"}`}
      className={`absolute right-2 top-2 flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-medium backdrop-blur-sm transition-colors ${
        photo.liked
          ? "border-[#c98b8b]/60 bg-[#c98b8b]/85 text-white"
          : "border-[#b79c72]/40 bg-[#f7f0e2]/90 text-[#8a6a44] hover:bg-[#fffdf8]"
      }`}
    >
      <Heart className={`h-3 w-3 ${photo.liked ? "fill-current" : ""}`} />
      {photo.likes}
    </button>
  </div>
);

export default PhotoLogEntry;
