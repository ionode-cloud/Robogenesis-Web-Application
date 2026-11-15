import { Router } from 'express';
import { BlogController } from '../controllers/blogController.js';
import { verifyAdmin } from '../middleware/authMiddleware.js';
import {
  uploadMedia,
  handleUploadErrors,
  validateMediaSizes,
} from '../middleware/uploadMiddleware.js';

const router = Router();

// Public Endpoints
router.get('/', BlogController.getPublishedBlogs);
router.get('/:id', BlogController.getBlogById);

// Admin Endpoints
router.get('/admin/all', verifyAdmin, BlogController.getAllBlogsAdmin);
router.post('/admin', verifyAdmin, BlogController.createBlogAdmin);
router.put('/admin/:id', verifyAdmin, BlogController.updateBlogAdmin);
router.delete('/admin/:id', verifyAdmin, BlogController.deleteBlogAdmin);
router.patch('/admin/:id/publish', verifyAdmin, BlogController.togglePublishAdmin);

// Admin Upload Endpoint with file validation
router.post(
  '/admin/upload',
  verifyAdmin,
  (req, res, next) => {
    uploadMedia.single('media')(req, res, (err) => {
      if (err) return handleUploadErrors(err, req, res, next);
      next();
    });
  },
  validateMediaSizes,
  BlogController.uploadMediaAdmin
);

export default router;

