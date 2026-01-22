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
 * Format: SHA1(sorted_params_as_query_string + api_secret)
 * 
 * IMPORTANT: According to Cloudinary docs, parameters should be:
 * 1. Sorted alphabetically by key
 * 2. Values should NOT be URL-encoded when building the string to sign
 * 3. But the final query string sent to API SHOULD be URL-encoded
 */
function generateSignature(params, apiSecret) {
  // Sort parameters alphabetically by key
  const sortedKeys = Object.keys(params).sort();
  
  // Build query string for signature - values should NOT be URL-encoded
  // This is the key difference - Cloudinary expects unencoded values in signature
  const queryString = sortedKeys
    .map(key => {
      const value = params[key];
      // Handle different value types
      if (Array.isArray(value)) {
        return value.map(v => `${key}[]=${v}`).join('&');
      }
      return `${key}=${value}`;
    })
    .join('&');
  
  // Create string to sign: queryString + apiSecret (no separator)
  const stringToSign = queryString + apiSecret;
  
  console.log('[Proxy] Signature generation:');
  console.log('[Proxy]   Query string (for signature, unencoded):', queryString);
  console.log('[Proxy]   String to sign (masked):', stringToSign.replace(apiSecret, '***SECRET***'));
  
  // Generate SHA-1 hash
  const signature = crypto.createHash('sha1').update(stringToSign, 'utf8').digest('hex');
  
  console.log('[Proxy]   Generated signature:', signature);
  
  return signature;
}

/**
 * Main proxy endpoint
 * Shopify will call: /apps/cloudinary/list?folder=prize-giving-2026
 * Your server should handle: /cloudinary/list?folder=prize-giving-2026
 */
app.get('/cloudinary/list', async (req, res) => {
  try {
    let folderPath = req.query.folder || '';
    
    // Remove leading slashes and media_library/folders/ prefix if present
    // Cloudinary API expects just the folder path, not the full console URL path
    folderPath = folderPath.replace(/^\/+/, ''); // Remove leading slashes
    folderPath = folderPath.replace(/^media_library\/folders\//, ''); // Remove media_library/folders/ prefix if present
    folderPath = folderPath.replace(/^Home\//, ''); // Remove "Home/" prefix if present (Home is the root folder)
    
    console.log(`[Proxy] Request for folder: ${folderPath}`);
    console.log(`[Proxy] Cloud Name: ${CLOUDINARY_CLOUD_NAME}`);
    console.log(`[Proxy] API Key: ${CLOUDINARY_API_KEY ? '***set***' : 'NOT SET'}`);
    console.log(`[Proxy] API Secret: ${CLOUDINARY_API_SECRET ? '***set***' : 'NOT SET'}`);
    
    if (!folderPath) {
      return res.status(400).json({ 
        error: 'Folder path is required',
        message: 'Please provide a folder parameter: ?folder=your-folder-name or ?folder=media_library/folders/your-folder-name'
      });
    }

    // Validate credentials
    if (!CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      console.error('[Proxy] Missing credentials!');
      return res.status(500).json({
        error: 'Server configuration error',
        message: 'Cloudinary API credentials not configured'
      });
    }

    // Generate Cloudinary API parameters
    // IMPORTANT: Do NOT include signature in params when generating signature
    const timestamp = Math.round(Date.now() / 1000);
    
    // Try with trailing slash - Cloudinary folders often need this
    const prefixWithSlash = folderPath.endsWith('/') ? folderPath : folderPath + '/';
    
    const params = {
      type: 'upload',
      prefix: prefixWithSlash,
      max_results: 500,
      api_key: CLOUDINARY_API_KEY,
      timestamp: timestamp.toString()
    };
    
    console.log(`[Proxy] Using prefix: "${prefixWithSlash}" (original: "${folderPath}")`);

    console.log('[Proxy] Parameters (before signature):', JSON.stringify(params, null, 2));

    // Generate signature (signature is NOT included in params yet)
    const signature = generateSignature(params, CLOUDINARY_API_SECRET);
    
    console.log('[Proxy] Generated signature:', signature);
    console.log('[Proxy] API Key being used:', CLOUDINARY_API_KEY);
    console.log('[Proxy] API Secret length:', CLOUDINARY_API_SECRET ? CLOUDINARY_API_SECRET.length : 'NOT SET');
    
    // Now add signature to params
    params.signature = signature;

    // Build final query string with signature included
    const queryString = Object.keys(params)
      .sort()
      .map(key => `${key}=${encodeURIComponent(params[key])}`)
      .join('&');

    // Call Cloudinary Admin API
    // Try Basic Auth first as a test, then fall back to signature if needed
    const apiUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image?${queryString}`;
    
    console.log(`[Proxy] Calling Cloudinary API for folder: ${folderPath}`);
    console.log(`[Proxy] API URL (without credentials): ${apiUrl.replace(/api_key=[^&]+/, 'api_key=***').replace(/signature=[^&]+/, 'signature=***')}`);
    
    // Try with Basic Auth to verify credentials work
    const basicAuth = Buffer.from(`${CLOUDINARY_API_KEY}:${CLOUDINARY_API_SECRET}`).toString('base64');
    
    const response = await fetch(apiUrl, {
      headers: {
        'Authorization': `Basic ${basicAuth}`
      }
    });
    const data = await response.json();
    
    console.log(`[Proxy] Cloudinary response status: ${response.status}`);
    console.log(`[Proxy] Full API response:`, JSON.stringify(data, null, 2));
    
    if (!response.ok) {
      console.error('[Proxy] Cloudinary error response:', JSON.stringify(data, null, 2));
    }

    if (response.ok) {
      console.log(`[Proxy] Success: Found ${data.resources?.length || 0} images`);
      console.log(`[Proxy] Total count: ${data.total_count || 0}`);
      console.log(`[Proxy] First few resources:`, data.resources?.slice(0, 3).map(r => ({
        public_id: r.public_id,
        folder: r.folder,
        format: r.format
      })));
      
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
