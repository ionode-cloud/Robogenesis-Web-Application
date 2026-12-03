import { useState, useEffect, useCallback, useRef } from 'react';
import {
  FiFileText,
  FiPlusCircle,
  FiSearch,
  FiEdit2,
  FiTrash2,
  FiEye,
  FiEyeOff,
  FiUploadCloud,
  FiVideo,
  FiImage,
  FiCheck,
  FiX,
  FiRefreshCw,
  FiPlay,
  FiClock,
  FiCalendar,
  FiAlertCircle,
  FiCheckCircle,
  FiLayers,
} from 'react-icons/fi';

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_SIZE = 200 * 1024 * 1024; // 200 MB
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

export default function AdminBlogManagement({
  API_BASE,
  token,
  onBlogsUpdated,
  onSessionExpired,
  selectedDate = '',
  globalSearch = '',
}) {
  const [blogs, setBlogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'published' | 'draft'
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBlogId, setEditingBlogId] = useState(null);
  const [previewBlog, setPreviewBlog] = useState(null);

  // Form state
  const initialFormState = {
    title: '',
    category: 'Robotics & AI',
    readTime: '4 min read',
    description: '',
    content: '',
    imageUrl: '',
    videoUrl: '',
    published: true,
    tags: '',
  };
  const [formData, setFormData] = useState(initialFormState);
  const [formMsg, setFormMsg] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Upload states
  const [imageProgress, setImageProgress] = useState(0);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageError, setImageError] = useState(null);

  const [videoProgress, setVideoProgress] = useState(0);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [videoError, setVideoError] = useState(null);

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  // Helper to resolve media URL
  const resolveMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
      return url;
    }
    return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  // Fetch blogs
  const fetchBlogs = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      setError('Administrator session token required. Please sign in.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/admin/blogs`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (res.status === 401) {
        setError('Administrator session expired or unauthorized (401). Please sign in again.');
        if (onSessionExpired) {
          onSessionExpired();
        }
        return;
      }

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to load blogs from admin endpoint.');
      }

      const data = await res.json();
      const list = data.blogs || [];
      setBlogs(list);
      if (onBlogsUpdated) {
        onBlogsUpdated(list.length);
      }
    } catch (err) {
      console.error('[AdminBlogManagement] Error fetching blogs:', err);
      setError(err.message || 'Failed to retrieve blogs.');
    } finally {
      setIsLoading(false);
    }
  }, [API_BASE, token, onBlogsUpdated, onSessionExpired]);

  useEffect(() => {
    fetchBlogs();
  }, [fetchBlogs]);

  // Handle open create modal
  const handleOpenCreate = () => {
    setEditingBlogId(null);
    setFormData(initialFormState);
    setFormMsg(null);
    setImageError(null);
    setVideoError(null);
    setImageProgress(0);
    setVideoProgress(0);
    setIsFormOpen(true);
  };

  // Handle open edit modal
  const handleOpenEdit = (blog) => {
    setEditingBlogId(blog.id);
    setFormData({
      title: blog.title || '',
      category: blog.category || 'Robotics & AI',
      readTime: blog.readTime || '4 min read',
      description: blog.description || '',
      content: blog.content || '',
      imageUrl: blog.imageUrl || '',
      videoUrl: blog.videoUrl || '',
      published: blog.published !== false,
      tags: Array.isArray(blog.tags) ? blog.tags.join(', ') : '',
    });
    setFormMsg(null);
    setImageError(null);
    setVideoError(null);
    setImageProgress(0);
    setVideoProgress(0);
    setIsFormOpen(true);
  };

  // Handle file upload with progress via XMLHttpRequest
  const uploadFile = (file, type) => {
    return new Promise((resolve, reject) => {
      // 1. Validation
      if (type === 'image') {
        setImageError(null);
        if (file.size > MAX_IMAGE_SIZE) {
          const errMsg = `Image size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds 10 MB limit.`;
          setImageError(errMsg);
          return reject(new Error(errMsg));
        }
        const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
        const validExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
        const validMime = ALLOWED_IMAGE_TYPES.includes(file.type);
        if (!validExt && !validMime) {
          const errMsg = 'Invalid image format. Allowed formats: JPG, JPEG, PNG, WebP.';
          setImageError(errMsg);
          return reject(new Error(errMsg));
        }
        setIsUploadingImage(true);
        setImageProgress(0);
      } else if (type === 'video') {
        setVideoError(null);
        if (file.size > MAX_VIDEO_SIZE) {
          const errMsg = `Video size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds 200 MB limit.`;
          setVideoError(errMsg);
          return reject(new Error(errMsg));
        }
        const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
        const validExt = ['.mp4', '.webm', '.mov'].includes(ext);
        const validMime = ALLOWED_VIDEO_TYPES.includes(file.type);
        if (!validExt && !validMime) {
          const errMsg = 'Invalid video format. Allowed formats: MP4, WebM, MOV.';
          setVideoError(errMsg);
          return reject(new Error(errMsg));
        }
        setIsUploadingVideo(true);
        setVideoProgress(0);
      }

      // 2. Prepare XHR for Progress Tracking
      const xhr = new XMLHttpRequest();
      const uploadUrl = `${API_BASE}/api/admin/blogs/upload`;

      xhr.open('POST', uploadUrl, true);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          if (type === 'image') {
            setImageProgress(percent);
          } else {
            setVideoProgress(percent);
          }
        }
      };

      xhr.onload = () => {
        if (type === 'image') setIsUploadingImage(false);
        if (type === 'video') setIsUploadingVideo(false);

        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText);
            resolve(data);
          } catch {
            reject(new Error('Invalid response from upload server.'));
          }
        } else {
          try {
            const data = JSON.parse(xhr.responseText);
            const err = new Error(data.error || 'Upload failed.');
            if (type === 'image') setImageError(err.message);
            if (type === 'video') setVideoError(err.message);
            reject(err);
          } catch {
            const err = new Error(`Server returned HTTP ${xhr.status}`);
            if (type === 'image') setImageError(err.message);
            if (type === 'video') setVideoError(err.message);
            reject(err);
          }
        }
      };

      xhr.onerror = () => {
        if (type === 'image') {
          setIsUploadingImage(false);
          setImageError('Network error during image upload.');
        } else {
          setIsUploadingVideo(false);
          setVideoError('Network error during video upload.');
        }
        reject(new Error('Network error during upload.'));
      };

      const payload = new FormData();
      payload.append('media', file);
      xhr.send(payload);
    });
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFile(file, 'image');
      setFormData((prev) => ({ ...prev, imageUrl: res.fileUrl }));
      setImageProgress(100);
    } catch (err) {
      console.warn('[Image Upload Error]', err.message);
    }
  };

  const handleVideoFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFile(file, 'video');
      setFormData((prev) => ({ ...prev, videoUrl: res.fileUrl }));
      setVideoProgress(100);
    } catch (err) {
      console.warn('[Video Upload Error]', err.message);
    }
  };

  // Toggle publish
  const handleTogglePublish = async (id, currentStatus) => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/blogs/${id}/publish`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!res.ok) throw new Error('Failed to toggle status.');
      const data = await res.json();
      setBlogs((prev) =>
        prev.map((b) => (b.id === id ? { ...b, published: data.blog.published } : b))
      );
    } catch {
      alert('Could not update blog publish status.');
    }
  };

  // Delete blog
  const handleDeleteBlog = async (id, title) => {
    if (!window.confirm(`Are you sure you want to permanently delete the blog "${title}"?`)) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/admin/blogs/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('Failed to delete blog.');
      setBlogs((prev) => prev.filter((b) => b.id !== id));
      if (onBlogsUpdated) {
        onBlogsUpdated(blogs.length - 1);
      }
    } catch {
      alert('Failed to delete blog.');
    }
  };

  // Save blog (Create or Update)
  const handleSubmitBlog = async (e) => {
    e.preventDefault();
    setFormMsg(null);

    if (!formData.title.trim()) {
      setFormMsg({ type: 'error', text: 'Blog title is required.' });
      return;
    }

    if (!formData.description.trim()) {
      setFormMsg({ type: 'error', text: 'Short description is required.' });
      return;
    }

    setIsSaving(true);
    try {
      const url = editingBlogId
        ? `${API_BASE}/api/admin/blogs/${editingBlogId}`
        : `${API_BASE}/api/admin/blogs`;
      const method = editingBlogId ? 'PUT' : 'POST';

      const tagsArray = formData.tags
        ? formData.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [];

      const payload = {
        title: formData.title.trim(),
        category: formData.category.trim(),
        readTime: formData.readTime.trim(),
        description: formData.description.trim(),
        content: formData.content.trim(),
        imageUrl: formData.imageUrl,
        videoUrl: formData.videoUrl,
        published: formData.published,
        tags: tagsArray,
      };

      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save blog post.');
      }

      if (editingBlogId) {
        setBlogs((prev) => prev.map((b) => (b.id === editingBlogId ? data.blog : b)));
      } else {
        setBlogs((prev) => [data.blog, ...prev]);
        if (onBlogsUpdated) onBlogsUpdated(blogs.length + 1);
      }

      setIsFormOpen(false);
    } catch (err) {
      setFormMsg({ type: 'error', text: err.message || 'Error saving blog.' });
    } finally {
      setIsSaving(false);
    }
  };

  // Filtered blogs (supports global search + calendar date filter)
  const filteredBlogs = blogs.filter((b) => {
    // 1. Calendar Date Filter
    if (selectedDate) {
      const bDate = b.createdAt || b.publishedAt || b.date;
      if (bDate) {
        const d = new Date(bDate);
        if (!isNaN(d.getTime())) {
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const dd = String(d.getDate()).padStart(2, '0');
          if (`${yyyy}-${mm}-${dd}` !== selectedDate) {
            return false;
          }
        } else {
          return false;
        }
      } else {
        return false;
      }
    }

    const q = (globalSearch || search).toLowerCase().trim();
    const matchesSearch =
      !q ||
      b.title?.toLowerCase().includes(q) ||
      b.description?.toLowerCase().includes(q) ||
      b.category?.toLowerCase().includes(q) ||
      (Array.isArray(b.tags) && b.tags.some((t) => t.toLowerCase().includes(q)));

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'published' && b.published) ||
      (statusFilter === 'draft' && !b.published);

    const matchesCat = categoryFilter === 'all' || b.category === categoryFilter;

    return matchesSearch && matchesStatus && matchesCat;
  });

  const categories = Array.from(new Set(blogs.map((b) => b.category).filter(Boolean)));
  const publishedCount = blogs.filter((b) => b.published).length;
  const draftCount = blogs.filter((b) => !b.published).length;

  return (
    <div className="admin-blogs-tab-root">
      {/* 1. Header Bar with stats and actions */}
      <div className="admin-panel-card admin-blogs-header-card" style={{ marginBottom: '22px' }}>
        <div className="admin-blogs-header-row">
          <div>
            <h2 className="admin-panel-title">
              <FiFileText size={20} style={{ marginRight: 8, color: '#0284c7' }} />
              Blog &amp; Media Management
            </h2>
            <p className="admin-panel-desc">
              Create, edit, publish, and upload media (images up to 10MB, videos up to 200MB)
              for public website and Robo Lab.
            </p>
          </div>

          <div className="admin-blogs-header-actions">
            <button className="btn-admin-topbar-action primary" onClick={handleOpenCreate}>
              <FiPlusCircle size={16} style={{ marginRight: 6 }} />
              Create New Blog
            </button>
            <button className="btn-admin-topbar-action" onClick={fetchBlogs} title="Refresh blogs">
              <FiRefreshCw size={15} />
            </button>
          </div>
        </div>

        {/* Stats Pill Row */}
        <div className="admin-blogs-stats-bar">
          <div className="admin-bstat-item">
            <span className="admin-bstat-label">Total Blogs</span>
            <span className="admin-bstat-val">{blogs.length}</span>
          </div>
          <div className="admin-bstat-item">
            <span className="admin-bstat-label">Published</span>
            <span className="admin-bstat-val" style={{ color: '#10b981' }}>
              {publishedCount}
            </span>
          </div>
          <div className="admin-bstat-item">
            <span className="admin-bstat-label">Drafts</span>
            <span className="admin-bstat-val" style={{ color: '#d97706' }}>
              {draftCount}
            </span>
          </div>
        </div>
      </div>

      {/* Error / Session Banner */}
      {error && (
        <div
          className="admin-blogs-error-banner"
          style={{
            marginBottom: '18px',
            padding: '12px 18px',
            borderRadius: '10px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#dc2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FiAlertCircle size={18} style={{ flexShrink: 0 }} />
            <span style={{ fontSize: '13.5px', fontWeight: 600 }}>{error}</span>
          </div>
          {onSessionExpired && (
            <button
              type="button"
              className="btn-admin-modal-action primary"
              style={{ padding: '6px 14px', fontSize: '12px' }}
              onClick={onSessionExpired}
            >
              Sign In Again
            </button>
          )}
        </div>
      )}

      {/* 2. Search & Filter Bar */}
      <div className="admin-filter-bar" style={{ marginBottom: '18px' }}>
        <div className="admin-search-input-wrap">
          <FiSearch className="admin-search-icon" size={16} />
          <input
            type="text"
            className="admin-search-input"
            placeholder="Search blogs by title, excerpt, category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="admin-filter-reset-btn"
              onClick={() => setSearch('')}
              style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)' }}
            >
              ✕
            </button>
          )}
        </div>

        <div className="admin-filter-group">
          <select
            className="admin-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses ({blogs.length})</option>
            <option value="published">Published Only ({publishedCount})</option>
            <option value="draft">Drafts Only ({draftCount})</option>
          </select>

          {categories.length > 0 && (
            <select
              className="admin-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* 3. Blogs Table Card */}
      <div className="admin-panel-card admin-blogs-table-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="admin-table-wrap">
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '60px', color: 'var(--admin-text-muted)' }}>
              <FiRefreshCw className="spin-icon" size={28} style={{ marginBottom: 12 }} />
              <p>Loading blogs from database...</p>
            </div>
          ) : filteredBlogs.length === 0 ? (
            <div className="admin-empty-state-card">
              <FiFileText size={42} style={{ color: '#94a3b8', marginBottom: 12 }} />
              <h4>No Blogs Found</h4>
              <p style={{ color: 'var(--admin-text-muted)', fontSize: '14px', maxWidth: '420px', margin: '0 auto' }}>
                {selectedDate
                  ? `No blogs created or published on ${selectedDate}. Try clearing the calendar filter.`
                  : search || globalSearch || statusFilter !== 'all' || categoryFilter !== 'all'
                  ? 'No blogs match your filter criteria. Try clearing filters.'
                  : 'Get started by creating your first technical blog post.'}
              </p>
              <button
                className="btn-admin-topbar-action primary"
                onClick={handleOpenCreate}
                style={{ marginTop: '16px' }}
              >
                + Create Blog
              </button>
            </div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ width: '70px', minWidth: '70px' }}>Media</th>
                  <th style={{ minWidth: '170px' }}>Title &amp; Summary</th>
                  <th style={{ minWidth: '100px' }}>Category</th>
                  <th style={{ minWidth: '85px' }}>Media Type</th>
                  <th style={{ minWidth: '95px' }}>Created Date</th>
                  <th style={{ textAlign: 'center', minWidth: '80px' }}>Status</th>
                  <th style={{ textAlign: 'right', minWidth: '135px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBlogs.map((b) => {
                  const hasImg = Boolean(b.imageUrl);
                  const hasVid = Boolean(b.videoUrl);

                  return (
                    <tr key={b.id}>
                      {/* Media Thumbnail */}
                      <td data-label="Media">
                        <div className="admin-blog-thumb-box">
                          {hasImg ? (
                            <img
                              src={resolveMediaUrl(b.imageUrl)}
                              alt={b.title}
                              className="admin-blog-thumb"
                            />
                          ) : (
                            <div className="admin-blog-thumb-placeholder">
                              <FiLayers size={18} />
                            </div>
                          )}
                          {hasVid && (
                            <span className="admin-blog-thumb-vid-badge" title="Video attached">
                              <FiPlay size={9} style={{ fill: '#fff' }} />
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Title & Description */}
                      <td data-label="Title & Summary">
                        <div className="admin-blog-title-cell">
                          <strong className="admin-blog-title-text">{b.title}</strong>
                          <span className="admin-blog-desc-text">
                            {b.description || b.content?.slice(0, 90) + '...'}
                          </span>
                        </div>
                      </td>

                      {/* Category */}
                      <td data-label="Category">
                        <span className="domain-pill">{b.category || 'Robotics'}</span>
                      </td>

                      {/* Media indicators */}
                      <td data-label="Media Type">
                        <div className="admin-media-badges-cell" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {hasImg && (
                            <span
                              className="admin-media-badge"
                              title="Image attached (Max 10MB)"
                              style={{ color: '#0284c7', background: 'rgba(2, 132, 199, 0.1)' }}
                            >
                              <FiImage size={12} /> Image
                            </span>
                          )}
                          {hasVid && (
                            <span
                              className="admin-media-badge"
                              title="Video attached (Max 200MB)"
                              style={{ color: '#7c3aed', background: 'rgba(124, 58, 237, 0.1)' }}
                            >
                              <FiVideo size={12} /> Video
                            </span>
                          )}
                          {!hasImg && !hasVid && (
                            <span style={{ fontSize: '11px', color: '#94a3b8' }}>Text Only</span>
                          )}
                        </div>
                      </td>

                      {/* Created Date */}
                      <td data-label="Created Date" style={{ fontSize: '12.5px', color: 'var(--admin-text-muted)', whiteSpace: 'nowrap' }}>
                        {new Date(b.createdAt || Date.now()).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>

                      {/* Status toggle pill */}
                      <td data-label="Status">
                        <span
                          className={`status-pill-badge ${b.published ? 'resolved' : 'in-review'}`}
                          onClick={() => handleTogglePublish(b.id, b.published)}
                          title="Click to toggle publish status"
                          style={{ cursor: 'pointer' }}
                        >
                          ● {b.published ? 'Published' : 'Draft'}
                        </span>
                      </td>

                      {/* Action buttons */}
                      <td data-label="Actions" style={{ textAlign: 'right' }}>
                        <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                          {/* Preview / View */}
                          <button
                            type="button"
                            className="btn-table-action view"
                            onClick={() => setPreviewBlog(b)}
                            title="Preview blog article"
                            aria-label="Preview blog"
                          >
                            <FiEye size={13} />
                            <span>View</span>
                          </button>

                          {/* Edit */}
                          <button
                            type="button"
                            className="btn-table-action"
                            onClick={() => handleOpenEdit(b)}
                            title="Edit blog"
                            aria-label="Edit blog"
                          >
                            <FiEdit2 size={13} />
                            <span>Edit</span>
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            className="btn-table-action danger"
                            onClick={() => handleDeleteBlog(b.id, b.title)}
                            title="Delete blog"
                            aria-label="Delete blog"
                          >
                            <FiTrash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* 4. CREATE / EDIT BLOG MODAL */}
      {isFormOpen && (
        <div
          className="admin-modal-overlay"
          onClick={() => !isSaving && setIsFormOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="admin-modal-box admin-blog-edit-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiFileText size={18} color="#0284c7" />
                {editingBlogId ? 'Edit Blog Article' : 'Create New Technical Blog'}
              </h3>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setIsFormOpen(false)}
                disabled={isSaving}
              >
                ✕
              </button>
            </div>

            {formMsg && (
              <div className={`admin-modal-alert-pill ${formMsg.type}`}>
                {formMsg.type === 'error' ? <FiAlertCircle size={15} /> : <FiCheckCircle size={15} />}
                <span>{formMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleSubmitBlog} className="admin-blog-modal-form">
              {/* Blog Title */}
              <div className="admin-input-group">
                <label>
                  Blog Title <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  className="admin-text-input"
                  placeholder="e.g. Real-Time SLAM Navigation with ROS2 Humble on Quadruped"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              {/* Category & Read Time Grid */}
              <div className="admin-form-two-col">
                <div className="admin-input-group">
                  <label>Category / Specialization</label>
                  <input
                    type="text"
                    className="admin-text-input"
                    placeholder="e.g. Robotics & AI, Bionics, Embedded"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  />
                </div>

                <div className="admin-input-group">
                  <label>Estimated Read Time</label>
                  <input
                    type="text"
                    className="admin-text-input"
                    placeholder="e.g. 4 min read"
                    value={formData.readTime}
                    onChange={(e) => setFormData({ ...formData, readTime: e.target.value })}
                  />
                </div>
              </div>

              {/* Short Description */}
              <div className="admin-input-group">
                <label>
                  Short Summary / Excerpt <span style={{ color: '#ef4444' }}>*</span>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', marginLeft: '6px' }}>
                    (Appears on blog card &amp; Robo Lab bottom-right widget)
                  </span>
                </label>
                <textarea
                  className="admin-textarea"
                  rows={2}
                  placeholder="Provide a concise 1-2 sentence technical overview of this blog..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                />
              </div>

              {/* Full Article Content */}
              <div className="admin-input-group">
                <label>
                  Full Article Content
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', marginLeft: '6px' }}>
                    (Supports markdown: ### Headings, - Bullet lists, paragraphs)
                  </span>
                </label>
                <textarea
                  className="admin-textarea"
                  rows={6}
                  placeholder="Write the full technical article content here..."
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                />
              </div>

              {/* MEDIA UPLOAD SECTION */}
              <div className="admin-media-upload-section">
                <h4 className="admin-media-section-title">
                  Media Attachments (Validated &amp; Stored on Server)
                </h4>

                <div className="admin-media-grid">
                  {/* 1. Image Upload Box (Max 10 MB) */}
                  <div className="admin-media-box">
                    <div className="admin-media-box-header">
                      <span className="admin-media-box-title">
                        <FiImage size={15} style={{ marginRight: 6, color: '#0284c7' }} />
                        Blog Cover Image
                      </span>
                      <span className="admin-media-box-limit">Max 10 MB (JPG, PNG, WebP)</span>
                    </div>

                    <input
                      type="file"
                      ref={imageInputRef}
                      onChange={handleImageFileChange}
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      style={{ display: 'none' }}
                    />

                    {formData.imageUrl ? (
                      <div className="admin-media-preview-wrap">
                        <img
                          src={resolveMediaUrl(formData.imageUrl)}
                          alt="Cover Preview"
                          className="admin-media-preview-img"
                        />
                        <div className="admin-media-preview-actions">
                          <button
                            type="button"
                            className="btn-admin-media-change"
                            onClick={() => imageInputRef.current?.click()}
                          >
                            Replace Image
                          </button>
                          <button
                            type="button"
                            className="btn-admin-media-remove"
                            onClick={() => setFormData({ ...formData, imageUrl: '' })}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="admin-media-dropzone"
                        onClick={() => imageInputRef.current?.click()}
                      >
                        <FiUploadCloud size={24} style={{ color: '#0284c7', marginBottom: 6 }} />
                        <span className="admin-dropzone-prompt">
                          {isUploadingImage ? 'Uploading Image...' : 'Click or Drag Image to Upload'}
                        </span>
                        <span className="admin-dropzone-sub">JPG, JPEG, PNG, WebP (up to 10 MB)</span>
                      </div>
                    )}

                    {/* Progress Bar */}
                    {isUploadingImage && (
                      <div className="admin-progress-bar-wrap">
                        <div
                          className="admin-progress-bar-fill"
                          style={{ width: `${imageProgress}%` }}
                        />
                        <span className="admin-progress-text">{imageProgress}% uploaded</span>
                      </div>
                    )}

                    {/* Error display */}
                    {imageError && (
                      <div className="admin-upload-error-pill">
                        <FiAlertCircle size={13} /> {imageError}
                      </div>
                    )}

                    {/* Direct URL input fallback */}
                    <div style={{ marginTop: '8px' }}>
                      <input
                        type="url"
                        className="admin-text-input sm"
                        placeholder="Or paste external image URL..."
                        value={formData.imageUrl}
                        onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* 2. Video Upload Box (Max 200 MB) */}
                  <div className="admin-media-box">
                    <div className="admin-media-box-header">
                      <span className="admin-media-box-title">
                        <FiVideo size={15} style={{ marginRight: 6, color: '#7c3aed' }} />
                        Robo Lab Video Clip
                      </span>
                      <span className="admin-media-box-limit">Max 200 MB (MP4, WebM, MOV)</span>
                    </div>

                    <input
                      type="file"
                      ref={videoInputRef}
                      onChange={handleVideoFileChange}
                      accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
                      style={{ display: 'none' }}
                    />

                    {formData.videoUrl ? (
                      <div className="admin-media-preview-wrap">
                        <video
                          src={resolveMediaUrl(formData.videoUrl)}
                          className="admin-media-preview-video"
                          controls
                        />
                        <div className="admin-media-preview-actions">
                          <button
                            type="button"
                            className="btn-admin-media-change"
                            onClick={() => videoInputRef.current?.click()}
                          >
                            Replace Video
                          </button>
                          <button
                            type="button"
                            className="btn-admin-media-remove"
                            onClick={() => setFormData({ ...formData, videoUrl: '' })}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="admin-media-dropzone"
                        onClick={() => videoInputRef.current?.click()}
                      >
                        <FiVideo size={24} style={{ color: '#7c3aed', marginBottom: 6 }} />
                        <span className="admin-dropzone-prompt">
                          {isUploadingVideo ? 'Uploading Video...' : 'Click or Drag Video to Upload'}
                        </span>
                        <span className="admin-dropzone-sub">MP4, WebM, MOV (up to 200 MB)</span>
                      </div>
                    )}

                    {/* Progress Bar */}
                    {isUploadingVideo && (
                      <div className="admin-progress-bar-wrap">
                        <div
                          className="admin-progress-bar-fill video"
                          style={{ width: `${videoProgress}%` }}
                        />
                        <span className="admin-progress-text">{videoProgress}% uploaded</span>
                      </div>
                    )}

                    {/* Error display */}
                    {videoError && (
                      <div className="admin-upload-error-pill">
                        <FiAlertCircle size={13} /> {videoError}
                      </div>
                    )}

                    {/* Direct URL input fallback */}
                    <div style={{ marginTop: '8px' }}>
                      <input
                        type="url"
                        className="admin-text-input sm"
                        placeholder="Or paste external video URL..."
                        value={formData.videoUrl}
                        onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Tags & Publish Switch */}
              <div className="admin-form-switch-row">
                <div className="admin-tags-input-wrap">
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--admin-text-sub)', display: 'block', marginBottom: '6px' }}>
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    className="admin-text-input sm"
                    placeholder="ROS2, SLAM, AI, Bionics"
                    value={formData.tags}
                    onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                  />
                </div>

                <label className="admin-publish-toggle-box">
                  <input
                    type="checkbox"
                    checked={formData.published}
                    onChange={(e) => setFormData({ ...formData, published: e.target.checked })}
                  />
                  <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--admin-text-main)' }}>
                    Publish to Public Website &amp; Robo Lab
                  </span>
                </label>
              </div>

              {/* Actions Footer */}
              <div className="admin-blog-modal-actions">
                <button
                  type="button"
                  className="btn-admin-modal-action cancel"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSaving}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="btn-admin-modal-action preview"
                  onClick={() =>
                    setPreviewBlog({
                      ...formData,
                      id: 'preview_temp',
                      createdAt: new Date().toISOString(),
                    })
                  }
                >
                  <FiEye size={14} /> Preview
                </button>

                <button
                  type="submit"
                  className="btn-admin-modal-action primary"
                  disabled={isSaving || isUploadingImage || isUploadingVideo}
                >
                  {isSaving
                    ? 'Saving...'
                    : editingBlogId
                    ? 'Update Blog Article'
                    : 'Publish / Save Blog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. PREVIEW MODAL */}
      {previewBlog && (
        <div
          className="admin-modal-overlay"
          onClick={() => setPreviewBlog(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="admin-modal-box admin-blog-preview-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiEye size={16} /> Blog Preview
              </h4>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setPreviewBlog(null)}
              >
                ✕
              </button>
            </div>

            <div className="admin-blog-preview-body">
              {previewBlog.videoUrl ? (
                <div style={{ borderRadius: '12px', overflow: 'hidden', marginBottom: '16px' }}>
                  <video
                    src={resolveMediaUrl(previewBlog.videoUrl)}
                    poster={resolveMediaUrl(previewBlog.imageUrl)}
                    controls
                    style={{ width: '100%', maxHeight: '340px', background: '#000' }}
                  />
                </div>
              ) : previewBlog.imageUrl ? (
                <div style={{ borderRadius: '12px', overflow: 'hidden', marginBottom: '16px' }}>
                  <img
                    src={resolveMediaUrl(previewBlog.imageUrl)}
                    alt={previewBlog.title}
                    style={{ width: '100%', maxHeight: '340px', objectFit: 'cover' }}
                  />
                </div>
              ) : null}

              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="domain-pill">{previewBlog.category || 'Robotics'}</span>
                <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>
                  {previewBlog.readTime || '4 min read'}
                </span>
              </div>

              <h2 style={{ fontSize: '20px', fontWeight: 700, margin: '0 0 10px', color: 'var(--admin-text-main)' }}>
                {previewBlog.title}
              </h2>

              <p style={{ fontSize: '14px', lineHeight: 1.6, color: 'var(--admin-text-sub)', fontWeight: 500 }}>
                {previewBlog.description}
              </p>

              {previewBlog.content && (
                <div
                  style={{
                    fontSize: '13.5px',
                    lineHeight: 1.6,
                    color: 'var(--admin-text-sub)',
                    marginTop: '16px',
                    whiteSpace: 'pre-line',
                  }}
                >
                  {previewBlog.content}
                </div>
              )}
            </div>

            <div
              className="admin-blog-modal-actions admin-blog-preview-actions"
              style={{
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              {previewBlog.id !== 'preview_temp' ? (
                <button
                  type="button"
                  className="btn-admin-modal-action cancel admin-preview-delete-btn"
                  style={{ color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                  onClick={() => {
                    const id = previewBlog.id;
                    const title = previewBlog.title;
                    setPreviewBlog(null);
                    handleDeleteBlog(id, title);
                  }}
                  title="Delete blog permanently"
                >
                  <FiTrash2 size={14} /> Delete Blog
                </button>
              ) : <div className="admin-modal-spacer" />}

              <div className="admin-blog-modal-actions-right" style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                {previewBlog.id !== 'preview_temp' && (
                  <button
                    type="button"
                    className="btn-admin-modal-action primary"
                    onClick={() => {
                      const b = previewBlog;
                      setPreviewBlog(null);
                      handleOpenEdit(b);
                    }}
                    title="Edit blog content"
                  >
                    <FiEdit2 size={14} /> Edit Blog
                  </button>
                )}
                <button
                  type="button"
                  className="btn-admin-modal-action cancel"
                  onClick={() => setPreviewBlog(null)}
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

