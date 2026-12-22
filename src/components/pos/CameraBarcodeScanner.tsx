"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { Camera, X, AlertCircle, ScanBarcode } from "lucide-react";

interface DetectedBarcode {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
}

export default function CameraBarcodeScanner({
  open,
  onDetected,
  onClose,
}: {
  open: boolean;
  onDetected: (code: string) => void;
  onClose: () => void;
}) {
  const { lang, t } = useLanguage();
  const isMy = lang === "my";

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onDetectedRef = useRef(onDetected);
  const lastScannedRef = useRef<{ code: string; at: number }>({
    code: "",
    at: 0,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastCode, setLastCode] = useState<string | null>(null);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let isDetecting = false;
    let stream: MediaStream | null = null;
    let timerId: ReturnType<typeof setInterval> | null = null;

    async function startCamera() {
      setErrorMsg(null);
      setLastCode(null);

      const DetectorClass = (
        window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
      ).BarcodeDetector;

      if (!DetectorClass) {
        setErrorMsg(
          isMy
            ? "ဤ Browser တွင် Camera Barcode Scan မပံ့ပိုးသေးပါ — Android Chrome / Edge ဖြင့် သုံးပါ (သို့မဟုတ်) Search အကွက်တွင် Barcode ရိုက်ထည့်ပါ။"
            : "Camera barcode detection is not supported in this browser. Use Android Chrome/Edge or type/scan into the search box.",
        );
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMsg(
          isMy
            ? "Camera ဖွင့်ခွင့် မရရှိပါ (HTTPS လင့်ခ်ဖြစ်ရန်နှင့် Camera Permission ပေးထားရန် လိုအပ်ပါသည်)။"
            : "Camera access is unavailable. Ensure HTTPS is enabled and camera permission is granted.",
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const detector = new DetectorClass({
          formats: [
            "ean_13",
            "ean_8",
            "upc_a",
            "upc_e",
            "code_128",
            "code_39",
            "qr_code",
          ],
        });

        timerId = setInterval(async () => {
          if (
            cancelled ||
            isDetecting ||
            !videoRef.current ||
            videoRef.current.readyState < 2
          ) {
            return;
          }
          isDetecting = true;
          try {
            const barcodes = await detector.detect(videoRef.current);
            const raw = barcodes[0]?.rawValue?.trim();
            if (!raw || cancelled) return;

            const now = Date.now();
            if (
              lastScannedRef.current.code === raw &&
              now - lastScannedRef.current.at < 1600
            ) {
              return;
            }

            lastScannedRef.current = { code: raw, at: now };
            setLastCode(raw);

            if (typeof navigator !== "undefined" && "vibrate" in navigator) {
              navigator.vibrate(60);
            }

            onDetectedRef.current(raw);
          } catch {
            // Ignore single-frame detection errors
          } finally {
            isDetecting = false;
          }
        }, 280);
      } catch {
        if (!cancelled) {
          setErrorMsg(
            isMy
              ? "ဖုန်းကင်မရာ ဖွင့်၍မရပါ — Browser Settings တွင် Camera Permission ခွင့်ပြုပေးပါ။"
              : "Unable to open camera. Please allow camera permission in your browser settings.",
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (timerId) clearInterval(timerId);
      if (stream) {
        stream.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, [open, isMy]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-100 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#171B2B] border border-[#2C334D] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#252B42] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{t.scannerTitle}</h3>
              <p className="text-[11px] text-slate-400">{t.scannerSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {errorMsg ? (
            <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          ) : (
            <div className="relative aspect-4/3 w-full rounded-2xl overflow-hidden bg-black border border-[#2C334D]">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-64 h-36 rounded-2xl border-2 border-rose-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex items-center justify-center">
                  <div className="w-56 h-0.5 bg-rose-500 animate-pulse" />
                </div>
              </div>
            </div>
          )}

          {lastCode && (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-300 font-mono flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <ScanBarcode className="w-4 h-4" />
                Scanned: {lastCode}
              </span>
              <span className="text-[11px]">
                {isMy ? "ထည့်ပြီး ✓" : "Added ✓"}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-2xl bg-[#0E111B] hover:bg-[#232940] text-xs font-semibold text-slate-200 border border-[#2B324B]"
          >
            {t.scannerClose}
          </button>
        </div>
      </div>
    </div>
  );
}