import { Router } from 'express';
import { AdminController } from '../controllers/adminController.js';
import { BlogController } from '../controllers/blogController.js';
import { verifyAdmin } from '../middleware/authMiddleware.js';
import {
  uploadMedia,
  handleUploadErrors,
  validateMediaSizes,
} from '../middleware/uploadMiddleware.js';

const router = Router();

// Protect all admin routes with verifyAdmin middleware
router.use(verifyAdmin);

// Enquiries
router.get('/enquiries', AdminController.getEnquiries);
router.patch('/enquiries/:id/status', AdminController.updateEnquiryStatus);
router.delete('/enquiries/:id', AdminController.deleteEnquiry);

// Registered Users
router.get('/users', AdminController.getUsers);
router.delete('/users/:id', AdminController.deleteUser);

// Admin Credentials Management
router.get('/credentials', AdminController.getAdminCredentials);
router.post('/credentials', AdminController.createAdminCredential);
router.put('/credentials/:id', AdminController.updateAdminCredential);
router.delete('/credentials/:id', AdminController.deleteAdminCredential);

// Blog Management
router.get('/blogs', BlogController.getAllBlogsAdmin);
router.post('/blogs', BlogController.createBlogAdmin);
router.put('/blogs/:id', BlogController.updateBlogAdmin);
router.delete('/blogs/:id', BlogController.deleteBlogAdmin);
router.patch('/blogs/:id/publish', BlogController.togglePublishAdmin);

// Media Upload (Images up to 10MB, Videos up to 200MB)
router.post(
  '/blogs/upload',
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
