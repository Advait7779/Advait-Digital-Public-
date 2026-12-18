import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, SpeakerSimpleHigh, SpeakerSimpleSlash } from '@phosphor-icons/react';

export default function TechVideoPlayer({
  src,
  title = 'Advait Digital Portal',
  url = 'advaitdigital.co.in',
  className = '',
}) {
  const videoRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [userManuallyPaused, setUserManuallyPaused] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!userManuallyPaused) {
            video.play().catch(() => {});
            setIsPaused(false);
          }
        } else {
          video.pause();
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(video);
    return () => observer.disconnect();
  }, [userManuallyPaused]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch((err) => console.log(err));
      setIsPaused(false);
      setUserManuallyPaused(false);
    } else {
      videoRef.current.pause();
      setIsPaused(true);
      setUserManuallyPaused(true);
    }
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 14 }}
      whileInView={{ opacity: 1, scale: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className={`relative mx-auto w-full group select-none ${className}`}
    >
      {/* Subtle Tech Ambient Glow */}
      <div className="pointer-events-none absolute -inset-2 rounded-3xl bg-gradient-to-tr from-[#f36308]/15 via-emerald-500/10 to-amber-300/15 blur-2xl opacity-60 transition duration-500 group-hover:opacity-90" />

      {/* Sleek Titanium-Edge Tech Display Chassis */}
      <div
        onClick={togglePlay}
        className="relative w-full rounded-2xl p-[1.5px] bg-gradient-to-b from-neutral-400/50 via-neutral-700/70 to-neutral-900 shadow-[0_28px_64px_-16px_rgba(24,22,20,0.38)] cursor-pointer transition-shadow duration-300 group-hover:shadow-[0_32px_72px_-14px_rgba(24,22,20,0.48)]"
      >
        <div className="w-full rounded-[15px] bg-[#141313] overflow-hidden flex flex-col">
          {/* Top Digital-Services Telemetry Strip */}
          <div className="h-8 bg-[#1b1a1a] border-b border-white/[0.07] px-3 sm:px-3.5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse shrink-0" />
              <span className="text-[10px] font-mono font-semibold uppercase tracking-widest text-neutral-300 truncate">
                {url}
              </span>
            </div>
          </div>

          {/* Unobstructed 16:9 Video Screen */}
          <div className="relative w-full aspect-[16/9] bg-black overflow-hidden flex items-center justify-center">
            <video
              ref={videoRef}
              src={encodeURI(src)}
              className="w-full h-full object-cover"
              autoPlay
              loop
              muted={isMuted}
              playsInline
            />

            {/* Subtle top glass reflection */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.04] via-transparent to-transparent pointer-events-none z-10" />

            {/* Center Play Overlay when Paused */}
            {isPaused && (
              <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center z-20 transition-opacity duration-200">
                <div className="w-14 h-14 rounded-full bg-[#f36308] text-white flex items-center justify-center shadow-2xl border border-white/25 transition-transform duration-200 group-hover:scale-105">
                  <Play size={24} weight="fill" className="ml-0.5" />
                </div>
              </div>
            )}
          </div>

          {/* Bottom Console Control Bar (Keeps Video & Subtitles Unobstructed) */}
          <div className="h-10 bg-[#181717] border-t border-white/[0.07] px-3 sm:px-3.5 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#f36308] shrink-0" />
              <span className="text-[11px] sm:text-xs font-medium text-neutral-200 truncate">
                {title}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                className="w-7 h-7 rounded-md bg-white/[0.07] hover:bg-[#f36308] border border-white/[0.08] flex items-center justify-center text-neutral-200 hover:text-white transition duration-200 cursor-pointer"
                aria-label={isPaused ? 'Play video' : 'Pause video'}
              >
                {isPaused ? <Play size={12} weight="fill" /> : <Pause size={12} weight="fill" />}
              </button>

              <button
                type="button"
                onClick={toggleMute}
                className="h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.08] flex items-center gap-1.5 text-neutral-200 text-[11px] font-medium transition duration-200 cursor-pointer"
                aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
              >
                {isMuted ? (
                  <>
                    <SpeakerSimpleSlash size={13} weight="bold" className="text-[#f36308]" />
                    <span className="hidden sm:inline">Unmute</span>
                  </>
                ) : (
                  <>
                    <SpeakerSimpleHigh size={13} weight="bold" className="text-emerald-400" />
                    <span className="hidden sm:inline">Mute</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Minimal Studio Monitor Stand Silhouette */}
      <div className="pointer-events-none flex flex-col items-center">
        <div className="w-16 sm:w-20 h-2 bg-gradient-to-b from-neutral-800 to-neutral-600 shadow-inner" />
        <div className="w-32 sm:w-40 h-1 rounded-b-full bg-gradient-to-r from-neutral-400 via-neutral-700 to-neutral-400 shadow-md opacity-80" />
      </div>
    </motion.div>
  );
}
