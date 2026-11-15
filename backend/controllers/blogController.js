import { Storage } from '../services/storage.js';
import { deleteUploadedFile } from '../middleware/uploadMiddleware.js';

export const BlogController = {
  // Public: Get all published blogs
  getPublishedBlogs(req, res) {
    try {
      const blogs = Storage.getBlogs({ publishedOnly: true });
      return res.json({
        total: blogs.length,
        blogs,
      });
    } catch (err) {
      console.error('[BlogController.getPublishedBlogs] Error:', err);
      return res.status(500).json({ error: 'Failed to retrieve published blogs.' });
    }
  },

  // Public: Get single blog by ID or slug
  getBlogById(req, res) {
    try {
      const { id } = req.params;
      const blog = Storage.findBlogById(id);
      if (!blog) {
        return res.status(404).json({ error: 'Blog not found.' });
      }
      if (!blog.published) {
        // If it's a draft and requester is not authenticated admin
        if (!req.user || req.user.role !== 'admin') {
          return res.status(404).json({ error: 'Blog not found.' });
        }
      }
      return res.json({ blog });
    } catch (err) {
      console.error('[BlogController.getBlogById] Error:', err);
      return res.status(500).json({ error: 'Failed to retrieve blog post.' });
    }
  },

  // Admin: Get all blogs (including drafts)
  getAllBlogsAdmin(req, res) {
    try {
      const blogs = Storage.getBlogs({ publishedOnly: false });
      const publishedCount = blogs.filter((b) => b.published).length;
      const draftCount = blogs.filter((b) => !b.published).length;

      return res.json({
        total: blogs.length,
        publishedCount,
        draftCount,
        blogs,
      });
    } catch (err) {
      console.error('[BlogController.getAllBlogsAdmin] Error:', err);
      return res.status(500).json({ error: 'Failed to retrieve admin blogs list.' });
    }
  },

  // Admin: Create new blog
  createBlogAdmin(req, res) {
    try {
      const { title, description, content, imageUrl, videoUrl, published, author, category, readTime, tags } = req.body;

      if (!title || !title.trim()) {
        return res.status(400).json({ error: 'Blog title is required.' });
      }

      const newBlog = Storage.createBlog({
        title,
        description,
        content,
        imageUrl,
        videoUrl,
        published: published !== undefined ? published : true,
        author: author || req.user?.name || 'Robogenesis Team',
        category,
        readTime,
        tags,
      });

      return res.status(201).json({
        message: 'Blog created successfully.',
        blog: newBlog,
      });
    } catch (err) {
      console.error('[BlogController.createBlogAdmin] Error:', err);
      return res.status(500).json({ error: err.message || 'Failed to create blog.' });
    }
  },

  // Admin: Update existing blog
  updateBlogAdmin(req, res) {
    try {
      const { id } = req.params;
      const updates = req.body;

      const existing = Storage.findBlogById(id);
      if (!existing) {
        return res.status(404).json({ error: 'Blog not found.' });
      }

      // If media URL changed, cleanup previous local uploaded files if they are replaced
      if (updates.imageUrl && existing.imageUrl && updates.imageUrl !== existing.imageUrl) {
        deleteUploadedFile(existing.imageUrl);
      }
      if (updates.videoUrl && existing.videoUrl && updates.videoUrl !== existing.videoUrl) {
        deleteUploadedFile(existing.videoUrl);
      }

      const updated = Storage.updateBlog(id, updates);
      return res.json({
        message: 'Blog updated successfully.',
        blog: updated,
      });
    } catch (err) {
      console.error('[BlogController.updateBlogAdmin] Error:', err);
      return res.status(500).json({ error: err.message || 'Failed to update blog.' });
    }
  },

  // Admin: Toggle publish / unpublish status
  togglePublishAdmin(req, res) {
    try {
      const { id } = req.params;
      const updated = Storage.togglePublishBlog(id);
      return res.json({
        message: `Blog is now ${updated.published ? 'Published' : 'Unpublished (Draft)'}.`,
        blog: updated,
      });
    } catch (err) {
      console.error('[BlogController.togglePublishAdmin] Error:', err);
      return res.status(500).json({ error: err.message || 'Failed to update blog status.' });
    }
  },

  // Admin: Delete blog
  deleteBlogAdmin(req, res) {
    try {
      const { id } = req.params;
      const existing = Storage.findBlogById(id);
      if (!existing) {
        return res.status(404).json({ error: 'Blog not found or already deleted.' });
      }

      // Cleanup media files from disk
      if (existing.imageUrl) {
        deleteUploadedFile(existing.imageUrl);
      }
      if (existing.videoUrl) {
        deleteUploadedFile(existing.videoUrl);
      }

      Storage.deleteBlog(id);
      return res.json({ message: 'Blog and associated media deleted successfully.', id });
    } catch (err) {
      console.error('[BlogController.deleteBlogAdmin] Error:', err);
      return res.status(500).json({ error: 'Failed to delete blog.' });
    }
  },

  // Admin: Upload Media (Images up to 10MB, Videos up to 200MB)
  uploadMediaAdmin(req, res) {
    try {
      if (!req.file && (!req.files || req.files.length === 0)) {
        return res.status(400).json({ error: 'No media file provided.' });
      }

      const file = req.file || (req.files && req.files[0]);
      const fileUrl = `/uploads/${file.filename}`;

      return res.json({
        message: 'Media uploaded successfully.',
        fileUrl,
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        mediaType: file.mediaType,
      });
    } catch (err) {
      console.error('[BlogController.uploadMediaAdmin] Error:', err);
      return res.status(500).json({ error: 'Media upload failed.' });
    }
  },
};

export default BlogController;

