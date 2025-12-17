/**
 * Storage Module
 * 
 * Handles file upload, listing, and download operations using Supabase Storage.
 * All files are stored in a private bucket and accessed via signed URLs.
 */

import { supabase } from './supabase.js';

const BUCKET_NAME = 'college-files';

/**
 * Upload a file to Supabase Storage
 * @param {File} file - File object to upload
 * @returns {Promise<{success: boolean, error?: string, data?: Object}>} Upload result
 */
export async function uploadFile(file) {
  try {
    // Generate unique filename with timestamp to avoid conflicts
    const timestamp = Date.now();
    const sanitizedFilename = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const filePath = `${timestamp}_${sanitizedFilename}`;

    // Upload file to storage bucket
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (error) {
      return { success: false, error: error.message };
    }

    // Get file metadata
    const { data: fileData } = await supabase.storage
      .from(BUCKET_NAME)
      .list(filePath.split('/').slice(0, -1).join('/') || '', {
        limit: 1,
        search: filePath.split('/').pop()
      });

    return { 
      success: true, 
      data: {
        path: filePath,
        name: file.name,
        size: file.size,
        uploadedAt: new Date().toISOString()
      }
    };
  } catch (error) {
    return { success: false, error: error.message || 'Upload failed' };
  }
}

/**
 * List all files in the storage bucket
 * @returns {Promise<{success: boolean, files?: Array, error?: string}>} List result
 */
export async function listFiles() {
  try {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .list('');

    if (error) {
      return { success: false, error: error.message };
    }

    // Transform file data to include original filename and metadata
    const files = data
      .filter(file => file.name !== '.emptyFolderPlaceholder') // Filter out placeholder files
      .map(file => {
        // Extract original filename from stored filename (format: timestamp_originalname)
        const originalName = file.name.replace(/^\d+_/, '');
        
        return {
          path: file.name,
          name: originalName,
          size: file.metadata?.size || 0,
          uploadedAt: file.created_at || file.updated_at || new Date().toISOString(),
          id: file.id || file.name
        };
      })
      // Sort by upload date (newest first)
      .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

    return { success: true, files };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to list files' };
  }
}

/**
 * Get a signed URL for downloading a file
 * @param {string} filePath - Path to the file in storage
 * @param {number} expiresIn - URL expiration time in seconds (default: 3600)
 * @param {string} [downloadName] - Optional filename hint to force download
 * @returns {Promise<{success: boolean, url?: string, error?: string}>} Download URL result
 */
export async function getDownloadUrl(filePath, expiresIn = 3600, downloadName) {
  try {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(filePath, expiresIn, downloadName ? { download: downloadName } : undefined);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, url: data.signedUrl };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to generate download URL' };
  }
}

/**
 * Delete a file from storage
 * @param {string} filePath - Path to the file in storage
 * @returns {Promise<{success: boolean, error?: string}>} Delete result
 */
export async function deleteFile(filePath) {
  try {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([filePath]);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to delete file' };
  }
}

