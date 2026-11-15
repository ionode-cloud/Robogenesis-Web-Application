import { useState, useEffect, useMemo, useRef } from 'react';
import {
  FiSearch,
  FiClock,
  FiCalendar,
  FiArrowRight,
  FiPlay,
  FiVideo,
  FiImage,
  FiX,
  FiShare2,
  FiCheck,
  FiBookOpen,
  FiRefreshCw,
  FiLayers,
  FiUser,
  FiMaximize2,
} from 'react-icons/fi';
import { getApiUrl } from '../config/api.js';

export default function BlogsPage({ onNavigate, onOpenOs }) {
  const [blogs, setBlogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Detail Modal
  const [activeBlog, setActiveBlog] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const videoRef = useRef(null);

  // Fetch published blogs
  const fetchBlogs = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl('/api/blogs'));
      if (!res.ok) {
        throw new Error('Could not load blogs. Status: ' + res.status);
      }
      const data = await res.json();
      setBlogs(data.blogs || []);
    } catch (err) {
      console.error('[BlogsPage] Error fetching blogs:', err);
      setError('Unable to load articles from the database. Please verify your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
  }, []);

  // Lock body scroll when modal is open and handle ESC key
  useEffect(() => {
    if (!activeBlog) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeBlogModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [activeBlog]);

  const closeBlogModal = () => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    setActiveBlog(null);
    setCopiedLink(false);
  };

  const handleCopyLink = (blog) => {
    const url = `${window.location.origin}/blogs#${blog.slug || blog.id}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2400);
  };

  // Derive categories
  const categories = useMemo(() => {
    const set = new Set(['All']);
    blogs.forEach((b) => {
      if (b.category) set.add(b.category);
    });
    return Array.from(set);
  }, [blogs]);

  // Filtered blogs
  const filteredBlogs = useMemo(() => {
    return blogs.filter((blog) => {
      const matchesCategory =
        selectedCategory === 'All' || blog.category === selectedCategory;

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        blog.title?.toLowerCase().includes(q) ||
        blog.description?.toLowerCase().includes(q) ||
        blog.content?.toLowerCase().includes(q) ||
        blog.category?.toLowerCase().includes(q) ||
        blog.author?.toLowerCase().includes(q) ||
        (Array.isArray(blog.tags) && blog.tags.some((t) => t.toLowerCase().includes(q)));

      return matchesCategory && matchesSearch;
    });
  }, [blogs, selectedCategory, searchQuery]);

  // Format image/video URL helper
  const resolveMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
      return url;
    }
    return getApiUrl(url);
  };

  return (
    <div className="page-container page-enter blogs-page-wrapper">
      {/* 1. HERO SECTION */}
      <section className="blogs-hero-section">
        <div className="blogs-hero-ambient-glow" />
        <div className="container-fluid blogs-hero-container">
          <div className="blogs-hero-badge">
            <span className="blogs-badge-pulse" />
            <FiBookOpen size={14} style={{ marginRight: 6 }} />
            <span>ROBOGENESIS RESEARCH &amp; INNOVATION INSIGHTS</span>
          </div>

          <h1 className="blogs-hero-title">
            Engineering, Robotics &amp; <span className="gradient-text">AI Blogs</span>
          </h1>

          <p className="blogs-hero-lead">
            Technical deep dives, autonomous robotics research, firmware breakthroughs, and
            next-generation AI systems developed by the Robogenesis engineering teams.
          </p>

          {/* Search Bar & Filters */}
          <div className="blogs-controls-bar">
            <div className="blogs-search-wrap">
              <FiSearch className="blogs-search-icon" size={18} />
              <input
                type="text"
                placeholder="Search articles, robotics topics, algorithms..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="blogs-search-input"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="blogs-search-clear"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                >
                  <FiX size={15} />
                </button>
              )}
            </div>

            {/* Category Pills */}
            <div className="blogs-category-pills">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`blogs-cat-pill${selectedCategory === cat ? ' active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. BLOGS MAIN GRID */}
      <section className="blogs-content-section">
        <div className="container-fluid blogs-grid-container">
          {/* Loading Skeleton */}
          {isLoading && (
            <div className="blogs-grid">
              {[1, 2, 3].map((n) => (
                <div key={n} className="blog-card skeleton-card">
                  <div className="skeleton-media" />
                  <div className="skeleton-body">
                    <div className="skeleton-line sm" />
                    <div className="skeleton-line lg" />
                    <div className="skeleton-line md" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {!isLoading && error && (
            <div className="blogs-status-box error">
              <p>{error}</p>
              <button className="btn-primary" onClick={fetchBlogs} style={{ marginTop: '12px' }}>
                <FiRefreshCw size={15} style={{ marginRight: 6 }} /> Retry Loading
              </button>
            </div>
          )}

          {/* Empty State */}
          {!isLoading && !error && filteredBlogs.length === 0 && (
            <div className="blogs-status-box empty">
              <div className="blogs-empty-icon">
                <FiBookOpen size={42} />
              </div>
              <h3>No Articles Found</h3>
              <p>
                {searchQuery || selectedCategory !== 'All'
                  ? `No published articles matched your filter "${searchQuery || selectedCategory}".`
                  : 'No published articles are available at the moment. Please check back shortly.'}
              </p>
              {(searchQuery || selectedCategory !== 'All') && (
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  style={{ marginTop: '14px' }}
                >
                  Clear All Filters
                </button>
              )}
            </div>
          )}

          {/* Blogs Grid */}
          {!isLoading && !error && filteredBlogs.length > 0 && (
            <div className="blogs-grid">
              {filteredBlogs.map((blog, idx) => {
                const hasVideo = Boolean(blog.videoUrl);
                const hasImage = Boolean(blog.imageUrl);
                const formattedDate = new Date(blog.createdAt || Date.now()).toLocaleDateString(
                  'en-US',
                  {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  }
                );

                return (
                  <article
                    key={blog.id}
                    className="blog-card"
                    style={{ animationDelay: `${idx * 0.08}s` }}
                    onClick={() => setActiveBlog(blog)}
                  >
                    {/* Media Thumbnail Container */}
                    <div className="blog-card-media-wrap">
                      {hasImage ? (
                        <img
                          src={resolveMediaUrl(blog.imageUrl)}
                          alt={blog.title}
                          className="blog-card-img"
                          loading="lazy"
                        />
                      ) : (
                        <div className="blog-card-placeholder-img">
                          <FiLayers size={36} />
                        </div>
                      )}

                      {/* Video indicator badge */}
                      {hasVideo && (
                        <div className="blog-card-video-pill">
                          <FiPlay size={12} style={{ fill: '#ffffff', stroke: 'none' }} />
                          <span>Video Available</span>
                        </div>
                      )}

                      {/* Hover action overlay */}
                      <div className="blog-card-overlay">
                        <span className="blog-card-overlay-btn">
                          {hasVideo ? <FiPlay size={16} /> : <FiMaximize2 size={16} />}
                          <span>{hasVideo ? 'Watch Video' : 'Read Article'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="blog-card-body">
                      {/* Meta Pills */}
                      <div className="blog-card-meta-row">
                        <span className="blog-card-category">{blog.category || 'Robotics & AI'}</span>
                        <span className="blog-card-readtime">
                          <FiClock size={12} style={{ marginRight: 4 }} />
                          {blog.readTime || '3 min read'}
                        </span>
                      </div>

                      {/* Title */}
                      <h2 className="blog-card-title">{blog.title}</h2>

                      {/* Excerpt / Description */}
                      <p className="blog-card-desc">
                        {blog.description ||
                          (blog.content ? blog.content.slice(0, 140) + '...' : '')}
                      </p>

                      {/* Card Footer */}
                      <div className="blog-card-footer">
                        <div className="blog-card-author-info">
                          <div className="blog-card-avatar">
                            {(blog.author || 'RG').slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <span className="blog-card-author-name">
                              {blog.author || 'Robogenesis Team'}
                            </span>
                            <span className="blog-card-date">
                              <FiCalendar size={11} style={{ marginRight: 4 }} />
                              {formattedDate}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="blog-card-read-btn"
                          aria-label={`Read article: ${blog.title}`}
                        >
                          <FiArrowRight size={16} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 3. BLOG DETAILS MODAL / READER */}
      {activeBlog && (
        <div
          className="blogs-modal-backdrop"
          onClick={closeBlogModal}
          role="dialog"
          aria-modal="true"
        >
          <div className="blogs-modal-panel" onClick={(e) => e.stopPropagation()}>
            {/* Modal Close Button */}
            <button
              className="blogs-modal-close"
              onClick={closeBlogModal}
              aria-label="Close article modal"
            >
              <FiX size={20} />
            </button>

            {/* Media Player / Viewer */}
            <div className="blogs-modal-media-section">
              {activeBlog.videoUrl ? (
                <div className="blogs-modal-video-wrap">
                  <video
                    ref={videoRef}
                    src={resolveMediaUrl(activeBlog.videoUrl)}
                    poster={resolveMediaUrl(activeBlog.imageUrl)}
                    controls
                    autoPlay
                    playsInline
                    className="blogs-modal-video"
                  >
                    Your browser does not support the video tag.
                  </video>
                </div>
              ) : activeBlog.imageUrl ? (
                <div className="blogs-modal-img-wrap">
                  <img
                    src={resolveMediaUrl(activeBlog.imageUrl)}
                    alt={activeBlog.title}
                    className="blogs-modal-hero-img"
                  />
                </div>
              ) : null}
            </div>

            {/* Article Content Body */}
            <div className="blogs-modal-body">
              {/* Top metadata row */}
              <div className="blogs-modal-meta-bar">
                <div className="blogs-modal-tags">
                  <span className="blogs-modal-pill category">{activeBlog.category || 'Robotics'}</span>
                  <span className="blogs-modal-pill">
                    <FiClock size={12} style={{ marginRight: 4 }} />
                    {activeBlog.readTime || '3 min read'}
                  </span>
                  <span className="blogs-modal-pill">
                    <FiCalendar size={12} style={{ marginRight: 4 }} />
                    {new Date(activeBlog.createdAt || Date.now()).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </span>
                </div>

                <button
                  type="button"
                  className="blogs-modal-share-btn"
                  onClick={() => handleCopyLink(activeBlog)}
                  title="Copy link to article"
                >
                  {copiedLink ? (
                    <>
                      <FiCheck size={14} style={{ color: '#10b981' }} />
                      <span style={{ color: '#10b981' }}>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <FiShare2 size={14} />
                      <span>Share</span>
                    </>
                  )}
                </button>
              </div>

              {/* Title */}
              <h1 className="blogs-modal-title">{activeBlog.title}</h1>

              {/* Author & Lab byline */}
              <div className="blogs-modal-author-row">
                <div className="blogs-modal-avatar">
                  {(activeBlog.author || 'RG').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="blogs-modal-author-title">
                    {activeBlog.author || 'Robogenesis R&D Lab'}
                  </div>
                  <div className="blogs-modal-author-sub">Autonomous Systems Division</div>
                </div>
              </div>

              {/* Lead Summary Paragraph */}
              {activeBlog.description && (
                <div className="blogs-modal-lead-summary">
                  {activeBlog.description}
                </div>
              )}

              {/* Full Article Content */}
              <div className="blogs-modal-text-content">
                {activeBlog.content ? (
                  activeBlog.content.split('\n\n').map((paragraph, pIdx) => {
                    const trimmed = paragraph.trim();
                    if (!trimmed) return null;

                    // Markdown H3 headers
                    if (trimmed.startsWith('### ')) {
                      return (
                        <h3 key={pIdx} className="blogs-modal-h3">
                          {trimmed.replace(/^###\s+/, '')}
                        </h3>
                      );
                    }

                    // Markdown bullet lists
                    if (trimmed.includes('\n- ') || trimmed.startsWith('- ')) {
                      const items = trimmed
                        .split('\n')
                        .map((l) => l.trim())
                        .filter((l) => l.startsWith('- '));
                      return (
                        <ul key={pIdx} className="blogs-modal-bullet-list">
                          {items.map((item, itemIdx) => {
                            const itemText = item.replace(/^-\s+/, '');
                            return (
                              <li key={itemIdx}>
                                <span className="blogs-bullet-check">✓</span>
                                <span>{itemText}</span>
                              </li>
                            );
                          })}
                        </ul>
                      );
                    }

                    // Markdown numbered lists
                    if (trimmed.match(/^\d+\.\s+/)) {
                      const items = trimmed
                        .split('\n')
                        .map((l) => l.trim())
                        .filter((l) => l.match(/^\d+\.\s+/));
                      return (
                        <ol key={pIdx} className="blogs-modal-ordered-list">
                          {items.map((item, itemIdx) => (
                            <li key={itemIdx}>{item.replace(/^\d+\.\s+/, '')}</li>
                          ))}
                        </ol>
                      );
                    }

                    return (
                      <p key={pIdx} className="blogs-modal-paragraph">
                        {trimmed}
                      </p>
                    );
                  })
                ) : (
                  <p className="blogs-modal-paragraph">{activeBlog.description}</p>
                )}
              </div>

              {/* Tags Row */}
              {Array.isArray(activeBlog.tags) && activeBlog.tags.length > 0 && (
                <div className="blogs-modal-tag-cloud">
                  <span className="blogs-tag-label">Tags:</span>
                  {activeBlog.tags.map((tag, tIdx) => (
                    <span key={tIdx} className="blogs-tag-chip">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Modal Actions Footer */}
              <div className="blogs-modal-footer">
                <div className="blogs-modal-footer-left">
                  <button
                    className="btn-primary"
                    onClick={() => {
                      closeBlogModal();
                      if (onNavigate) {
                        onNavigate('contact', {
                          enquiryType: 'Research Consultation',
                          domain: activeBlog.category || 'Robotics & AI',
                          sourceTab: 'Blogs',
                          message: `I read your article "${activeBlog.title}" and would like to discuss technical implementation or partnership.`,
                        });
                      }
                    }}
                  >
                    <span>Contact Research Team</span>
                    <FiArrowRight size={15} style={{ marginLeft: 6 }} />
                  </button>

                  {onOpenOs && (
                    <button
                      className="os-window-header-pill"
                      onClick={() => {
                        closeBlogModal();
                        onOpenOs();
                      }}
                      style={{ fontSize: '12px' }}
                    >
                      <span>RoboLab</span>
                      <span className="os-pill-action">TEST IN LAB</span>
                    </button>
                  )}
                </div>

                <button className="btn-secondary" onClick={closeBlogModal}>
                  Close Reader
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

