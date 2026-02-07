/**
 * Fullscreen Utility Functions
 * 
 * Provides helper functions for managing fullscreen mode during exams.
 * Handles browser compatibility and provides a consistent API for fullscreen operations.
 */

/**
 * Check if the Fullscreen API is supported by the browser
 */
export const isFullscreenSupported = (): boolean => {
  return !!(
    document.fullscreenEnabled ||
    (document as any).webkitFullscreenEnabled ||
    (document as any).mozFullScreenEnabled ||
    (document as any).msFullscreenEnabled
  );
};

/**
 * Check if currently in fullscreen mode
 */
export const isFullscreen = (): boolean => {
  return !!(
    document.fullscreenElement ||
    (document as any).webkitFullscreenElement ||
    (document as any).mozFullScreenElement ||
    (document as any).msFullscreenElement
  );
};

/**
 * Request fullscreen mode for the document
 * @returns Promise that resolves when fullscreen is activated or rejects on error
 */
export const requestFullscreen = async (): Promise<void> => {
  const element = document.documentElement;

  try {
    if (element.requestFullscreen) {
      await element.requestFullscreen();
    } else if ((element as any).webkitRequestFullscreen) {
      await (element as any).webkitRequestFullscreen();
    } else if ((element as any).mozRequestFullScreen) {
      await (element as any).mozRequestFullScreen();
    } else if ((element as any).msRequestFullscreen) {
      await (element as any).msRequestFullscreen();
    } else {
      throw new Error("Fullscreen API not supported");
    }
  } catch (error) {
    console.error("Error requesting fullscreen:", error);
    throw error;
  }
};

/**
 * Exit fullscreen mode
 * @returns Promise that resolves when fullscreen is exited
 */
export const exitFullscreen = async (): Promise<void> => {
  try {
    if (document.exitFullscreen) {
      await document.exitFullscreen();
    } else if ((document as any).webkitExitFullscreen) {
      await (document as any).webkitExitFullscreen();
    } else if ((document as any).mozCancelFullScreen) {
      await (document as any).mozCancelFullScreen();
    } else if ((document as any).msExitFullscreen) {
      await (document as any).msExitFullscreen();
    }
  } catch (error) {
    console.error("Error exiting fullscreen:", error);
    throw error;
  }
};

/**
 * Get browser-specific fullscreen change event name
 */
export const getFullscreenChangeEvent = (): string => {
  if ('onfullscreenchange' in document) return 'fullscreenchange';
  if ('onwebkitfullscreenchange' in document) return 'webkitfullscreenchange';
  if ('onmozfullscreenchange' in document) return 'mozfullscreenchange';
  if ('onmsfullscreenchange' in document) return 'MSFullscreenChange';
  return 'fullscreenchange';
};

/**
 * Get browser-specific fullscreen error event name
 */
export const getFullscreenErrorEvent = (): string => {
  if ('onfullscreenerror' in document) return 'fullscreenerror';
  if ('onwebkitfullscreenerror' in document) return 'webkitfullscreenerror';
  if ('onmozfullscreenerror' in document) return 'mozfullscreenerror';
  if ('onmsfullscreenerror' in document) return 'MSFullscreenError';
  return 'fullscreenerror';
};

/**
 * Check if device is mobile
 */
export const isMobileDevice = (): boolean => {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  ) || window.innerWidth < 768;
};

/**
 * Get browser name for compatibility checks
 */
export const getBrowserName = (): string => {
  const userAgent = navigator.userAgent;
  if (userAgent.includes('Chrome')) return 'Chrome';
  if (userAgent.includes('Firefox')) return 'Firefox';
  if (userAgent.includes('Safari')) return 'Safari';
  if (userAgent.includes('Edge')) return 'Edge';
  if (userAgent.includes('MSIE') || userAgent.includes('Trident/')) return 'IE';
  return 'Unknown';
};

/**
 * Check if browser supports fullscreen with reliable detection
 */
export const hasFullscreenSupport = (): {
  supported: boolean;
  browser: string;
  mobile: boolean;
  message?: string;
} => {
  const browser = getBrowserName();
  const mobile = isMobileDevice();
  const supported = isFullscreenSupported();

  if (!supported) {
    return {
      supported: false,
      browser,
      mobile,
      message: 'Your browser does not support fullscreen mode. Please use Chrome, Firefox, or Edge.',
    };
  }

  if (mobile) {
    return {
      supported: true,
      browser,
      mobile,
      message: 'Mobile devices have limited fullscreen support. Tab switching will be monitored instead.',
    };
  }

  return { supported: true, browser, mobile };
};
