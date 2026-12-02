const photoBarcodeBars = Array.from({ length: 26 }, (_, index) => ({
  width: index % 5 === 0 ? 2 : 1,
  height: 10 + ((index * 7) % 14),
}));

const PhotoBarcode = ({
  className = "",
  tone = "blue",
}: {
  className?: string;
  tone?: "blue" | "brown";
}) => (
  <div className={`flex items-end justify-center gap-[1.5px] ${className}`} aria-hidden="true">
    {photoBarcodeBars.map((bar, index) => (
      <span
        key={index}
        className="rounded-sm"
        style={{
          width: bar.width,
          height: bar.height,
          backgroundColor:
            tone === "brown" ? "rgba(109, 86, 60, 0.7)" : "rgba(114, 128, 156, 0.7)",
        }}
      />
    ))}
  </div>
);

export default PhotoBarcode;
