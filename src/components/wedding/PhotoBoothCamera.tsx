import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  FlipHorizontal,
  ImagePlus,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import type { PhotoBoothMode } from "./PhotoBoothSetup";

type Shot = { blob: Blob; url: string };

const MODE_META: Record<PhotoBoothMode, { shots: number; label: string }> = {
  "strip-3": { shots: 3, label: "Strip 3" },
  "card-4": { shots: 4, label: "Card 4" },
  "pose-4": { shots: 4, label: "Pose 4" },
};

const POSE_EMOJI: Record<string, string> = {
  Peace: "✌️",
  Heart: "🫶",
  Silly: "😜",
  Duo: "🤝",
};

const PhotoBoothCamera = ({
  mode,
  poses = ["Peace", "Heart", "Silly", "Duo"],
  onComplete,
  onClose,
}: {
  mode: PhotoBoothMode;
  poses?: string[];
  onComplete: (blobs: Blob[]) => void;
  onClose: () => void;
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraTokenRef = useRef(0);
  const shotsRef = useRef<Shot[]>([]);
  const timersRef = useRef<number[]>([]);
  const finishedRef = useRef(false);

  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [shots, setShots] = useState<Shot[]>([]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(true);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState(false);

  const requiredShots = MODE_META[mode].shots;
  const currentPose =
    mode === "pose-4"
      ? poses[Math.min(shots.length, Math.max(0, poses.length - 1))]
      : null;

  const schedule = (fn: () => void, delay: number) => {
    const timer = window.setTimeout(fn, delay);
    timersRef.current.push(timer);
    return timer;
  };

  const clearTimers = () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const startCamera = async (nextFacing: "environment" | "user") => {
    const token = cameraTokenRef.current + 1;
    cameraTokenRef.current = token;
    stopCamera();
    setStarting(true);
    setError("");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera API not available in this browser context.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      if (token !== cameraTokenRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => undefined);
      }
    } catch (cameraError) {
      if (token !== cameraTokenRef.current) return;
      console.warn("Photobooth camera unavailable:", cameraError);
      setError(
        "Kamera tidak dapat dibuka pada peranti ini. Anda masih boleh pilih gambar dari galeri telefon.",
      );
    } finally {
      if (token === cameraTokenRef.current) setStarting(false);
    }
  };

  useEffect(() => {
    void startCamera(facingMode);

    return () => {
      cameraTokenRef.current += 1;
      clearTimers();
      stopCamera();
      shotsRef.current.forEach((shot) => URL.revokeObjectURL(shot.url));
      shotsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingMode]);

  const finish = (captured: Shot[]) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete(captured.map((shot) => shot.blob));
  };

  const addShot = (shot: Shot) => {
    const next = [...shotsRef.current, shot];
    shotsRef.current = next;
    setShots(next);
    setFlash(true);
    schedule(() => setFlash(false), 180);

    if (next.length >= requiredShots) {
      setRunning(false);
      schedule(() => finish(next), 900);
    } else {
      schedule(() => setCountdown(3), 900);
    }
  };

  const captureShot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const targetRatio =
      video.clientWidth && video.clientHeight
        ? video.clientWidth / video.clientHeight
        : width / height;

    let sourceX = 0;
    let sourceY = 0;
    let sourceWidth = width;
    let sourceHeight = height;

    if (width / height > targetRatio) {
      sourceWidth = height * targetRatio;
      sourceX = (width - sourceWidth) / 2;
    } else {
      sourceHeight = width / targetRatio;
      sourceY = (height - sourceHeight) / 2;
    }

    canvas.width = Math.round(sourceWidth);
    canvas.height = Math.round(sourceHeight);

    const context = canvas.getContext("2d");
    if (!context) return;

    context.save();
    if (facingMode === "user") {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.filter = "sepia(16%) saturate(124%) contrast(106%) brightness(1.03)";
    context.drawImage(
      video,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    context.restore();

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        addShot({ blob, url: URL.createObjectURL(blob) });
      },
      "image/jpeg",
      0.92,
    );
  };

  useEffect(() => {
    if (!running || countdown === null) return;

    if (countdown > 0) {
      const timer = schedule(() => {
        setCountdown((value) => (value === null ? null : value - 1));
      }, 850);
      return () => window.clearTimeout(timer);
    }

    const timer = schedule(() => {
      setCountdown(null);
      captureShot();
    }, 220);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, countdown]);

  const beginSequence = () => {
    clearTimers();
    shotsRef.current.forEach((shot) => URL.revokeObjectURL(shot.url));
    shotsRef.current = [];
    setShots([]);
    setRunning(true);
    setCountdown(3);
    finishedRef.current = false;
  };

  const restart = () => {
    beginSequence();
  };

  const handleFallbackFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );
    event.target.value = "";

    const remaining = requiredShots - shotsRef.current.length;
    const next = files
      .slice(0, remaining)
      .map((file) => ({ blob: file, url: URL.createObjectURL(file) }));

    if (next.length === 0) return;

    const merged = [...shotsRef.current, ...next];
    shotsRef.current = merged;
    setShots(merged);
    setRunning(false);
    setCountdown(null);

    if (merged.length >= requiredShots) {
      schedule(() => finish(merged), 450);
    }
  };

  return (
    <div className="fixed inset-0 z-[96] flex select-none flex-col bg-[#151515] p-3 text-white sm:p-5">
      <div className="z-20 flex items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white transition-colors hover:bg-black/60"
          aria-label="Tutup photobooth"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 rounded-full border border-[#d9a45b]/60 bg-[#1a1a1a] px-4 py-1.5 shadow-inner">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f0b35f]">
            Photobooth · {MODE_META[mode].label}
          </span>
        </div>

        {!error ? (
          <button
            type="button"
            onClick={() =>
              setFacingMode((current) => (current === "environment" ? "user" : "environment"))
            }
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white transition-colors hover:bg-black/60"
            aria-label="Tukar kamera"
          >
            <FlipHorizontal className="h-5 w-5" />
          </button>
        ) : (
          <span className="h-10 w-10" />
        )}
      </div>

      <div className="relative my-3 flex flex-1 items-center justify-center overflow-hidden rounded-[26px] border-4 border-[#2a2a2a] bg-black shadow-2xl">
        {flash && <div className="absolute inset-0 z-40 bg-white" />}

        <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover ${facingMode === "user" ? "-scale-x-100" : ""}`}
          />

          {starting && !error && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70">
              <Loader2 className="h-7 w-7 animate-spin text-white/80" />
            </div>
          )}

          {countdown !== null && countdown > 0 && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/30">
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-white/70">
                Bersedia...
              </p>
              <span
                key={countdown}
                className="mt-2 font-display text-[7rem] leading-none text-white drop-shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
              >
                {countdown}
              </span>
            </div>
          )}

          {currentPose && (
            <div className="absolute inset-x-3 top-3 z-20 rounded-full border border-white/20 bg-black/45 px-5 py-2 text-center backdrop-blur-md">
              <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#f0b35f]">
                Pose {shots.length + 1} / {requiredShots}
              </p>
              <p className="mt-0.5 font-display text-lg text-white">
                {currentPose} {POSE_EMOJI[currentPose] ?? ""}
              </p>
            </div>
          )}

          {!currentPose && shots.length > 0 && (
            <div className="absolute inset-x-3 top-3 z-20 rounded-full border border-white/15 bg-black/40 px-4 py-1.5 text-center backdrop-blur-md">
              <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-white/75">
                Gambar {shots.length} / {requiredShots}
              </p>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#171717]/95 p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-[#e9b26f]">
                <Camera className="h-7 w-7" />
              </div>
              <h3 className="font-display text-xl">Kamera peranti</h3>
              <p className="max-w-sm text-xs leading-relaxed text-white/70">{error}</p>
              <button
                type="button"
                onClick={() => fallbackInputRef.current?.click()}
                className="flex w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-[#c9a06a] px-5 py-3.5 text-sm font-semibold text-[#28231d]"
              >
                <ImagePlus className="h-5 w-5" />
                Pilih dari galeri
              </button>
            </div>
          )}
        </div>

        <canvas ref={canvasRef} className="hidden" />
      </div>

      {shots.length > 0 && (
        <div className="z-20 mb-2 flex items-center justify-center gap-2">
          {shots.map((shot, index) => (
            <div key={shot.url} className="relative h-14 w-11 overflow-hidden rounded-lg border border-white/25">
              <img src={shot.url} alt={`Gambar ${index + 1}`} className="h-full w-full object-cover" />
              <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#c9a06a] text-[#241f18]">
                <Check className="h-2.5 w-2.5" />
              </span>
            </div>
          ))}
          {Array.from({ length: Math.max(0, requiredShots - shots.length) }).map((_, index) => (
            <span
              key={`empty-${index}`}
              className="h-14 w-11 rounded-lg border border-dashed border-white/20 bg-white/5"
            />
          ))}
        </div>
      )}

      <div className="z-20 flex flex-col items-center gap-2 py-2">
        {!error && !running && shots.length < requiredShots && (
          <button
            type="button"
            onClick={beginSequence}
            disabled={starting}
            className="flex items-center gap-2 rounded-full bg-[#c9a06a] px-8 py-3.5 text-sm font-bold text-[#241f18] shadow-xl transition active:scale-95 disabled:opacity-60"
          >
            <Camera className="h-4 w-4" />
            {shots.length > 0 ? "Sambung" : "Mula"}
          </button>
        )}

        {running && (
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-5 py-2.5">
            <Loader2 className="h-4 w-4 animate-spin text-[#f0b35f]" />
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/75">
              {countdown !== null && countdown > 0 ? `Countdown ${countdown}` : "Ambil gambar..."}
            </span>
          </div>
        )}

        {shots.length > 0 && !running && shots.length < requiredShots && (
          <button
            type="button"
            onClick={restart}
            className="flex items-center gap-1.5 rounded-full border border-white/20 bg-black/40 px-4 py-2 text-[10px] font-medium text-white/80"
          >
            <RefreshCw className="h-3 w-3" />
            Mula semula
          </button>
        )}

        {!error && (
          <button
            type="button"
            onClick={() => fallbackInputRef.current?.click()}
            className="flex items-center gap-1.5 text-[10px] font-medium text-white/55 underline underline-offset-4"
          >
            <ImagePlus className="h-3 w-3" />
            Tambah dari galeri
          </button>
        )}

        <input
          ref={fallbackInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleFallbackFiles}
        />

        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/40">
          {shots.length} / {requiredShots} gambar · kamera vintage
        </p>
      </div>
    </div>
  );
};

export default PhotoBoothCamera;
