import { useEffect, useRef, useState, useCallback } from "react";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { addAuditEvent } from "@/store/slices/dataSlice";
import { generateEventHash } from "@/lib/examUtils";

interface UseMediaProctorOptions {
  attemptId: string;
  studentId: string;
  enabled: boolean;
}

/**
 * Manages camera/microphone streams for proctoring.
 * – Asks permission before exam start
 * – Provides a video ref for preview
 * – Monitors if camera is turned off and logs it
 * – Cleans up streams on exam completion
 */
export function useMediaProctor({ attemptId, studentId, enabled }: UseMediaProctorOptions) {
  const dispatch = useAppDispatch();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackCheckInterval = useRef<ReturnType<typeof setInterval>>();

  const [permissionStatus, setPermissionStatus] = useState<
    "pending" | "granted" | "denied" | "stopped"
  >("pending");
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);

  const logEvent = useCallback(
    (
      type: "camera-off" | "camera-on" | "proctoring-start" | "proctoring-denied",
      details: string
    ) => {
      dispatch(
        addAuditEvent({
          id: crypto.randomUUID(),
          attemptId,
          studentId,
          type,
          timestamp: new Date().toISOString(),
          details,
          hash: generateEventHash(`${type}-${attemptId}-${Date.now()}`),
        })
      );
    },
    [dispatch, attemptId, studentId]
  );

  /** Request camera + mic access */
  const requestPermission = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      streamRef.current = stream;
      setPermissionStatus("granted");
      setIsCameraOn(true);
      setIsMicOn(true);

      // Attach to video element
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      logEvent("proctoring-start", "Camera and microphone access granted — proctoring active");

      return true;
    } catch {
      setPermissionStatus("denied");
      logEvent("proctoring-denied", "Student denied camera/microphone access");
      return false;
    }
  }, [logEvent]);

  // ── Monitor track state (camera on/off) ─────────────────────
  useEffect(() => {
    if (!enabled || permissionStatus !== "granted") return;

    trackCheckInterval.current = setInterval(() => {
      const stream = streamRef.current;
      if (!stream) return;

      const videoTrack = stream.getVideoTracks()[0];
      const audioTrack = stream.getAudioTracks()[0];

      if (videoTrack) {
        const nowOn = videoTrack.enabled && videoTrack.readyState === "live";
        if (isCameraOn && !nowOn) {
          setIsCameraOn(false);
          logEvent("camera-off", "Camera was turned off or disconnected during exam");
        } else if (!isCameraOn && nowOn) {
          setIsCameraOn(true);
          logEvent("camera-on", "Camera was re-enabled during exam");
        }
      }

      if (audioTrack) {
        const micOn = audioTrack.enabled && audioTrack.readyState === "live";
        setIsMicOn(micOn);
      }
    }, 2000);

    return () => {
      if (trackCheckInterval.current) clearInterval(trackCheckInterval.current);
    };
  }, [enabled, permissionStatus, isCameraOn, logEvent]);

  /** Stop all media tracks */
  const stopMedia = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraOn(false);
    setIsMicOn(false);
    setPermissionStatus("stopped");
    if (trackCheckInterval.current) clearInterval(trackCheckInterval.current);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopMedia();
    };
  }, [stopMedia]);

  return {
    videoRef,
    permissionStatus,
    isCameraOn,
    isMicOn,
    requestPermission,
    stopMedia,
  };
}
