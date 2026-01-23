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

// Use built-in fetch for Node 18+, or node-fetch for older versions
let fetch;
try {
  // Try to use built-in fetch (Node 18+)
  fetch = globalThis.fetch || require('node-fetch');
} catch (e) {
  // Fallback to node-fetch if built-in fetch not available
  fetch = require('node-fetch');
}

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
const CLOUDINARY_CLOUD_NAME = (process.env.CLOUDINARY_CLOUD_NAME || 'die3uggzi').trim();
const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY ? process.env.CLOUDINARY_API_KEY.trim() : null;
const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET ? process.env.CLOUDINARY_API_SECRET.trim() : null;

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
    const folderPath = req.query.folder || '';
    
    console.log(`[Proxy] Request for folder: ${folderPath}`);
    console.log(`[Proxy] Cloud Name: ${CLOUDINARY_CLOUD_NAME}`);
    console.log(`[Proxy] API Key: ${CLOUDINARY_API_KEY ? '***set***' : 'NOT SET'}`);
    console.log(`[Proxy] API Secret: ${CLOUDINARY_API_SECRET ? '***set***' : 'NOT SET'}`);
    
    if (!folderPath) {
      return res.status(400).json({ 
        error: 'Folder path is required',
        message: 'Please provide a folder parameter: ?folder=your-folder-name'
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
    
    // Normalize folder path - remove leading/trailing slashes and prefixes
    let normalizedFolderPath = folderPath.trim();
    // Remove common prefixes that users might include
    normalizedFolderPath = normalizedFolderPath.replace(/^\/+/, ''); // Remove leading slashes
    normalizedFolderPath = normalizedFolderPath.replace(/^media_library\/folders\//, ''); // Remove media_library/folders/ prefix
    normalizedFolderPath = normalizedFolderPath.replace(/^Home\//, ''); // Remove Home/ prefix
    normalizedFolderPath = normalizedFolderPath.replace(/\/+$/, ''); // Remove trailing slashes
    
    console.log(`[Proxy] Original folder path: "${folderPath}"`);
    console.log(`[Proxy] Normalized folder path: "${normalizedFolderPath}"`);
    
    // Build query parameters (no signature needed with Basic Auth)
    const params = {
      max_results: 500,
      asset_folder: normalizedFolderPath, // Use asset_folder to filter by folder assignment
      type: 'upload'
    };

    console.log('[Proxy] Parameters:', JSON.stringify(params, null, 2));

    // Build query string
    const queryString = Object.keys(params)
      .sort()
      .map(key => `${key}=${encodeURIComponent(params[key])}`)
      .join('&');

    // Call Cloudinary Admin API with Basic Auth
    const apiUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image?${queryString}`;
    
    // Create Basic Auth header
    const authString = Buffer.from(`${CLOUDINARY_API_KEY}:${CLOUDINARY_API_SECRET}`).toString('base64');
    
    console.log(`[Proxy] Calling Cloudinary API for folder: ${folderPath}`);
    console.log(`[Proxy] API URL: ${apiUrl}`);
    console.log(`[Proxy] Using Basic Auth with API Key: ${CLOUDINARY_API_KEY}`);
    
    const response = await fetch(apiUrl, {
      headers: {
        'Authorization': `Basic ${authString}`
      }
    });
    const data = await response.json();
    
    console.log(`[Proxy] Cloudinary response status: ${response.status}`);
    if (!response.ok) {
      console.error('[Proxy] Cloudinary error response:', JSON.stringify(data, null, 2));
    }

    if (response.ok) {
      console.log(`[Proxy] Success: Found ${data.resources?.length || 0} images from Cloudinary API`);
      
      // Filter resources by asset_folder to ensure we only return images from the requested folder
      // Cloudinary's asset_folder parameter sometimes doesn't filter correctly, so we filter client-side
      let resources = data.resources || [];
      
      // Filter to only include images that match the requested folder
      const filteredResources = resources.filter(resource => {
        const resourceFolder = resource.asset_folder || '';
        // Compare normalized folder paths (case-insensitive, trimmed)
        const resourceFolderNormalized = resourceFolder.trim().toLowerCase();
        const requestedFolderNormalized = normalizedFolderPath.trim().toLowerCase();
        
        const matches = resourceFolderNormalized === requestedFolderNormalized;
        
        if (!matches && resources.length > 0) {
          console.log(`[Proxy] Filtering out image: ${resource.public_id} (folder: "${resourceFolder}" != requested: "${normalizedFolderPath}")`);
        }
        
        return matches;
      });
      
      console.log(`[Proxy] After filtering: ${filteredResources.length} images match folder "${normalizedFolderPath}"`);
      
      // Cloudinary list API doesn't return context by default
      // Fetch context for images that have context_updated_at (indicating they have metadata)
      const resourcesWithContext = await Promise.all(
        filteredResources.map(async (resource) => {
          // Only fetch context if the image has been updated with context
          if (resource.last_updated?.context_updated_at) {
            try {
              const contextUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image/upload/${encodeURIComponent(resource.public_id)}`;
              const contextResponse = await fetch(contextUrl, {
                headers: {
                  'Authorization': `Basic ${authString}`
                }
              });
              
              if (contextResponse.ok) {
                const contextData = await contextResponse.json();
                // Merge context into the resource
                if (contextData.context) {
                  resource.context = contextData.context;
                }
              }
            } catch (error) {
              console.error(`[Proxy] Error fetching context for ${resource.public_id}:`, error.message);
              // Continue without context if fetch fails
            }
          }
          return resource;
        })
      );
      
      // Return the filtered resources with context in the format expected by the gallery
      res.json({
        resources: resourcesWithContext,
        total_count: resourcesWithContext.length,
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
