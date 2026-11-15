import { useState, useEffect, useRef, useCallback } from 'react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiPlay,
  FiPause,
  FiVolume2,
  FiVolumeX,
  FiMinimize2,
  FiMaximize2,
  FiX,
  FiBookOpen,
  FiExternalLink,
  FiRadio,
} from 'react-icons/fi';
import { getApiUrl } from '../../config/api.js';

export default function RoboLabBlogWidget({ onOpenWin }) {
  const [blogs, setBlogs] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isClosed, setIsClosed] = useState(false);

  const videoRef = useRef(null);
  const timerRef = useRef(null);

  // Helper to resolve media URL
  const resolveMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
      return url;
    }
    return getApiUrl(url);
  };

  // Fetch published blogs
  useEffect(() => {
    let isMounted = true;
    const loadBlogs = async () => {
      try {
        const res = await fetch(getApiUrl('/api/blogs'));
        if (res.ok) {
          const data = await res.json();
          const published = data.blogs || [];
          if (isMounted) {
            setBlogs(published);
          }
        }
      } catch (err) {
        console.warn('[RoboLabBlogWidget] Could not load blogs:', err.message);
      }
    };
    loadBlogs();
    return () => {
      isMounted = false;
    };
  }, []);

  const total = blogs.length;
  const currentBlog = blogs[currentIndex] || null;
  const hasVideo = Boolean(currentBlog?.videoUrl);

  // Stop video playback safely
  const stopVideo = useCallback(() => {
    if (videoRef.current) {
      try {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      } catch {}
    }
  }, []);

  // Next Blog
  const nextBlog = useCallback(() => {
    stopVideo();
    setCurrentIndex((prev) => (total > 0 ? (prev + 1) % total : 0));
  }, [total, stopVideo]);

  // Previous Blog
  const prevBlog = useCallback(() => {
    stopVideo();
    setCurrentIndex((prev) => (total > 0 ? (prev - 1 + total) % total : 0));
  }, [total, stopVideo]);

  // Handle video ended event -> advance automatically
  const handleVideoEnded = () => {
    if (!isPaused) {
      nextBlog();
    }
  };

  // Auto-rotation timer for images / when video is not controlling rotation
  useEffect(() => {
    if (total <= 1 || isPaused || isHovered || isClosed || isMinimized) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    // If current blog has video, let video play to end before rotating (or 16s fallback)
    const duration = hasVideo ? 16000 : 8000;

    timerRef.current = setInterval(() => {
      nextBlog();
    }, duration);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [total, isPaused, isHovered, isClosed, isMinimized, hasVideo, nextBlog]);

  // When switching blogs, ensure video autoplays if present
  useEffect(() => {
    if (hasVideo && videoRef.current && !isClosed && !isMinimized) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {
        // Autoplay policy fallback: keep muted and retry
        if (videoRef.current) {
          videoRef.current.muted = true;
          videoRef.current.play().catch(() => {});
        }
      });
    }
  }, [currentIndex, hasVideo, isClosed, isMinimized]);

  // If closed or minimized, stop video
  useEffect(() => {
    if (isClosed || isMinimized) {
      stopVideo();
    }
  }, [isClosed, isMinimized, stopVideo]);

  if (blogs.length === 0) return null;

  // Closed state: Floating mini pill button to restore
  if (isClosed) {
    return (
      <button
        type="button"
        className="os-robolab-blog-restore-pill"
        onClick={() => setIsClosed(false)}
        title="Open Robo Lab Spotlight Blogs"
      >
        <FiRadio className="pulse-radio-icon" size={13} />
        <span>Blog Spotlight ({blogs.length})</span>
      </button>
    );
  }

  // Minimized state: Compact floating pill
  if (isMinimized) {
    return (
      <div
        className="os-robolab-blog-min-pill"
        onClick={() => setIsMinimized(false)}
        title="Expand Robo Lab Spotlight Blog"
      >
        <span className="os-blog-min-pulse" />
        <span className="os-blog-min-label">
          <strong>Spotlight:</strong> <span className="os-blog-min-title-text">{currentBlog?.title}</span>
        </span>
        <button
          type="button"
          className="os-blog-min-action"
          onClick={(e) => {
            e.stopPropagation();
            setIsMinimized(false);
          }}
          aria-label="Expand"
        >
          <FiMaximize2 size={12} />
        </button>
        <button
          type="button"
          className="os-blog-min-action close"
          onClick={(e) => {
            e.stopPropagation();
            setIsClosed(true);
          }}
          aria-label="Close"
        >
          <FiX size={12} />
        </button>
      </div>
    );
  }

  return (
    <aside
      className="os-robolab-blog-widget"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-label="Robo Lab Blog Media Spotlight"
    >
      {/* Glass Top Header */}
      <div className="os-blog-widget-header">
        <div className="os-blog-widget-badge">
          <span className="os-blog-live-dot" />
          <span className="os-blog-badge-text">ROBOLAB SPOTLIGHT</span>
          <span className="os-blog-index-pill">
            {currentIndex + 1} / {total}
          </span>
        </div>

        {/* Header window controls */}
        <div className="os-blog-widget-controls">
          <button
            type="button"
            className="os-blog-ctrl-btn"
            onClick={() => setIsPaused((prev) => !prev)}
            title={isPaused ? 'Resume auto-rotation' : 'Pause auto-rotation'}
          >
            {isPaused ? <FiPlay size={11} /> : <FiPause size={11} />}
          </button>

          <button
            type="button"
            className="os-blog-ctrl-btn"
            onClick={() => setIsMinimized(true)}
            title="Minimize to pill"
          >
            <FiMinimize2 size={11} />
          </button>

          <button
            type="button"
            className="os-blog-ctrl-btn close"
            onClick={() => {
              stopVideo();
              setIsClosed(true);
            }}
            title="Close spotlight widget"
          >
            <FiX size={11} />
          </button>
        </div>
      </div>

      {/* Media Display (Video or Image) */}
      <div className="os-blog-media-wrap">
        {hasVideo ? (
          <div className="os-blog-video-container">
            <video
              ref={videoRef}
              src={resolveMediaUrl(currentBlog.videoUrl)}
              poster={resolveMediaUrl(currentBlog.imageUrl)}
              autoPlay
              muted={isMuted}
              playsInline
              onEnded={handleVideoEnded}
              className="os-blog-video-el"
            />
            {/* Audio toggle button */}
            <button
              type="button"
              className="os-blog-mute-btn"
              onClick={() => {
                const nextMuted = !isMuted;
                setIsMuted(nextMuted);
                if (videoRef.current) {
                  videoRef.current.muted = nextMuted;
                }
              }}
              title={isMuted ? 'Unmute video audio' : 'Mute audio'}
            >
              {isMuted ? <FiVolumeX size={12} /> : <FiVolume2 size={12} />}
            </button>
          </div>
        ) : currentBlog?.imageUrl ? (
          <div className="os-blog-img-container">
            <img
              src={resolveMediaUrl(currentBlog.imageUrl)}
              alt={currentBlog.title}
              className="os-blog-img-el"
              loading="lazy"
            />
          </div>
        ) : (
          <div className="os-blog-placeholder-container">
            <FiBookOpen size={28} />
          </div>
        )}

        {/* Progress line */}
        <div className="os-blog-progress-line-track">
          <div
            className={`os-blog-progress-line-bar${isPaused || isHovered ? ' paused' : ''}`}
            key={currentIndex}
            style={{
              animationDuration: hasVideo ? '16s' : '8s',
            }}
          />
        </div>
      </div>

      {/* Content Body */}
      <div className="os-blog-body">
        <div className="os-blog-category-tag">{currentBlog?.category || 'Robotics & AI'}</div>

        <h4 className="os-blog-title" title={currentBlog?.title}>
          {currentBlog?.title}
        </h4>

        <p className="os-blog-desc">
          {currentBlog?.description ||
            (currentBlog?.content ? currentBlog.content.slice(0, 95) + '...' : '')}
        </p>

        {/* Widget Bottom Actions */}
        <div className="os-blog-bottom-row">
          {/* Navigation Arrows */}
          <div className="os-blog-nav-buttons">
            <button
              type="button"
              className="os-blog-nav-arrow"
              onClick={prevBlog}
              title="Previous article"
              aria-label="Previous article"
            >
              <FiChevronLeft size={14} />
            </button>
            <button
              type="button"
              className="os-blog-nav-arrow"
              onClick={nextBlog}
              title="Next article"
              aria-label="Next article"
            >
              <FiChevronRight size={14} />
            </button>
          </div>

          {/* Read on Website / Open in Lab */}
          <button
            type="button"
            className="os-blog-link-btn"
            onClick={(e) => {
              e.preventDefault();
              if (onOpenWin) {
                onOpenWin('win-section-blogs');
              }
            }}
            title="Open Blogs in Robo Lab window"
          >
            <span>Read Story</span>
            <FiExternalLink size={12} style={{ marginLeft: 4 }} />
          </button>
        </div>
      </div>
    </aside>
  );
}

