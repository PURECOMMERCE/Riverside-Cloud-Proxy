/**
 * Cloudinary Proxy Server for Shopify
 * 
 * This server acts as a proxy between your Shopify store and Cloudinary's API.
 * It securely calls Cloudinary's Admin API server-side to avoid CORS issues.
 * 
 * Setup:
 * 1. Install dependencies: npm install express node-fetch
 * 2. Set environment variables (see below)
 * 3. Run: node cloudinary-proxy-server.js
 * 4. Deploy to a hosting service (Heroku, Railway, etc.)
 * 5. Update Shopify app proxy URL to point to this server
 */

const express = require('express');
const crypto = require('crypto');
const fetch = require('node-fetch'); // Use 'node-fetch' for Node < 18, or built-in fetch for Node 18+

const app = express();

// Enable CORS for Shopify requests
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Parse query parameters
app.use(express.urlencoded({ extended: true }));

// Get Cloudinary credentials from environment variables
// Set these when deploying:
// CLOUDINARY_CLOUD_NAME=die3uggzi
// CLOUDINARY_API_KEY=your-api-key
// CLOUDINARY_API_SECRET=your-api-secret
const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'die3uggzi';
const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY;
const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET;

// Validate credentials
if (!CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
  console.error('ERROR: CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET must be set as environment variables');
  process.exit(1);
}

/**
 * Generate Cloudinary API signature
 */
function generateSignature(params, apiSecret) {
  // Sort parameters alphabetically
  const sortedKeys = Object.keys(params).sort();
  
  // Build query string
  const queryString = sortedKeys
    .map(key => `${key}=${encodeURIComponent(params[key])}`)
    .join('&');
  
  // Create string to sign: queryString + apiSecret
  const stringToSign = queryString + apiSecret;
  
  // Generate SHA-1 hash
  return crypto.createHash('sha1').update(stringToSign).digest('hex');
}

/**
 * Main proxy endpoint
 * Shopify will call: /apps/cloudinary/list?folder=prize-giving-2026
 * Your server should handle: /cloudinary/list?folder=prize-giving-2026
 */
app.get('/cloudinary/list', async (req, res) => {
  try {
    const folderPath = req.query.folder || '';
    
    console.log(`[Proxy] Request for folder: ${folderPath}`);
    
    if (!folderPath) {
      return res.status(400).json({ 
        error: 'Folder path is required',
        message: 'Please provide a folder parameter: ?folder=your-folder-name'
      });
    }

    // Generate Cloudinary API parameters
    const timestamp = Math.round(Date.now() / 1000);
    const params = {
      type: 'upload',
      prefix: folderPath,
      max_results: 500,
      api_key: CLOUDINARY_API_KEY,
      timestamp: timestamp.toString()
    };

    // Generate signature
    const signature = generateSignature(params, CLOUDINARY_API_SECRET);
    params.signature = signature;

    // Build final query string
    const queryString = Object.keys(params)
      .sort()
      .map(key => `${key}=${encodeURIComponent(params[key])}`)
      .join('&');

    // Call Cloudinary Admin API
    const apiUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image?${queryString}`;
    
    console.log(`[Proxy] Calling Cloudinary API for folder: ${folderPath}`);
    
    const response = await fetch(apiUrl);
    const data = await response.json();

    if (response.ok) {
      console.log(`[Proxy] Success: Found ${data.resources?.length || 0} images`);
      
      // Return the resources in the format expected by the gallery
      res.json({
        resources: data.resources || [],
        total_count: data.total_count || 0,
        next_cursor: data.next_cursor || null
      });
    } else {
      console.error(`[Proxy] Cloudinary API error:`, data);
      res.status(response.status).json({
        error: data.error?.message || 'Cloudinary API error',
        details: data
      });
    }
  } catch (error) {
    console.error('[Proxy] Error:', error);
    res.status(500).json({ 
      error: 'Internal server error', 
      message: error.message 
    });
  }
});

/**
 * Health check endpoint
 */
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok',
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key_set: !!CLOUDINARY_API_KEY,
    api_secret_set: !!CLOUDINARY_API_SECRET
  });
});

/**
 * Root endpoint
 */
app.get('/', (req, res) => {
  res.json({
    service: 'Cloudinary Proxy for Shopify',
    endpoints: {
      list: '/cloudinary/list?folder=YOUR_FOLDER_NAME',
      health: '/health'
    },
    usage: 'This proxy is called by Shopify at /apps/cloudinary/list'
  });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n✅ Cloudinary Proxy Server running on port ${PORT}`);
  console.log(`📡 Endpoint: http://localhost:${PORT}/cloudinary/list`);
  console.log(`🏥 Health check: http://localhost:${PORT}/health`);
  console.log(`\n⚠️  Remember to set environment variables:`);
  console.log(`   - CLOUDINARY_CLOUD_NAME=${CLOUDINARY_CLOUD_NAME}`);
  console.log(`   - CLOUDINARY_API_KEY=${CLOUDINARY_API_KEY ? '***set***' : 'NOT SET'}`);
  console.log(`   - CLOUDINARY_API_SECRET=${CLOUDINARY_API_SECRET ? '***set***' : 'NOT SET'}\n`);
});
