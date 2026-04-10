import express from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { authMiddleware, adminMiddleware } from './auth.ts';

const router = express.Router();

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Use memory storage instead of disk storage
const storage = multer.memoryStorage();

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit for videos and large images
});

router.post('/', authMiddleware, adminMiddleware, upload.array('media', 50), async (req, res) => {
  try {
    if (!req.files || (req.files as Express.Multer.File[]).length === 0) {
      return res.status(400).json({ message: 'No files uploaded' });
    }

    const files = req.files as Express.Multer.File[];
    
    // Upload all files to Cloudinary in parallel
    const uploadPromises = files.map(file => {
      return new Promise<string>((resolve, reject) => {
        // Determine resource type (image or video)
        const resourceType = file.mimetype.startsWith('video/') ? 'video' : 'image';
        
        const uploadStream = cloudinary.uploader.upload_stream(
          { 
            resource_type: resourceType, 
            folder: 'dqhair', // Save in a specific folder on Cloudinary
          },
          (error, result) => {
            if (error) return reject(error);
            if (result) resolve(result.secure_url);
          }
        );
        
        // Write buffer to stream
        uploadStream.end(file.buffer);
      });
    });

    const fileUrls = await Promise.all(uploadPromises);
    
    res.json({ urls: fileUrls });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ message: 'Server error during upload' });
  }
});

export default router;
