import mongoose from 'mongoose';

const blogSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      index: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    content: {
      type: String,
      default: '',
    },
    imageUrl: {
      type: String,
      default: '',
    },
    videoUrl: {
      type: String,
      default: '',
    },
    published: {
      type: Boolean,
      default: true,
      index: true,
    },
    author: {
      type: String,
      default: 'Robogenesis Team',
      trim: true,
    },
    category: {
      type: String,
      default: 'Robotics & AI',
      trim: true,
    },
    readTime: {
      type: String,
      default: '4 min read',
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export const BlogModel = mongoose.models.Blog || mongoose.model('Blog', blogSchema);
export default BlogModel;

