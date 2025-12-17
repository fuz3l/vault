/**
 * Authentication Module
 * 
 * Handles login, logout, and admin user validation.
 * Ensures only the admin user can access the dashboard.
 */

import { supabase } from './supabase.js';
import { ADMIN_USER_ID } from './config.js';

/**
 * Check if current user is authenticated and is the admin
 * @returns {Promise<boolean>} True if user is admin, false otherwise
 */
export async function isAdmin() {
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return false;
  }
  
  // Verify user ID matches admin user ID
  return user.id === ADMIN_USER_ID;
}

/**
 * Get current session
 * @returns {Promise<Object|null>} Session object or null
 */
export async function getSession() {
  const { data: { session }, error } = await supabase.auth.getSession();
  return session;
}

/**
 * Login with email and password
 * @param {string} email - User email
 * @param {string} password - User password
 * @returns {Promise<{success: boolean, error?: string}>} Login result
 */
export async function login(email, password) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      return { success: false, error: error.message };
    }

    // Verify the logged-in user is the admin
    if (data.user.id !== ADMIN_USER_ID) {
      // Immediately sign out non-admin users
      await supabase.auth.signOut();
      return { 
        success: false, 
        error: 'Access denied. Admin only.' 
      };
    }

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message || 'Login failed' };
  }
}

/**
 * Logout current user
 * @returns {Promise<void>}
 */
export async function logout() {
  await supabase.auth.signOut();
  // Use clean URL for production (Netlify will route /login to /index.html)
  window.location.href = '/login';
}

/**
 * Guard function to protect routes
 * Redirects to login if user is not authenticated or not admin
 * @returns {Promise<void>}
 */
export async function requireAdmin() {
  const session = await getSession();
  
  if (!session) {
    window.location.href = '/login';
    return;
  }

  const admin = await isAdmin();
  if (!admin) {
    await logout();
  }
}

/**
 * Listen for auth state changes
 * @param {Function} callback - Callback function to execute on auth change
 */
export function onAuthStateChange(callback) {
  supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
}

