/**
 * Simple test to verify Cloudinary credentials work at all
 */

const crypto = require('crypto');
const https = require('https');

const CLOUDINARY_CLOUD_NAME = 'die3uggzi';
const CLOUDINARY_API_KEY = '729763621617319';
const CLOUDINARY_API_SECRET = '0YSawBSRLUOdKNZmjV8DyHIAtvk';

// Generate signature for a simple API call
const timestamp = Math.round(Date.now() / 1000);
const params = {
  api_key: CLOUDINARY_API_KEY,
  max_results: 1,
  timestamp: timestamp.toString(),
  type: 'upload'
};

// Build query string for signature (unencoded)
const sortedKeys = Object.keys(params).sort();
const queryString = sortedKeys
  .map(key => `${key}=${params[key]}`)
  .join('&');

// Generate signature
const stringToSign = queryString + CLOUDINARY_API_SECRET;
const signature = crypto.createHash('sha1').update(stringToSign, 'utf8').digest('hex');

// Add signature to params
params.signature = signature;

// Build final URL (encoded)
const finalQueryString = Object.keys(params)
  .sort()
  .map(key => `${key}=${encodeURIComponent(params[key])}`)
  .join('&');

const url = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image?${finalQueryString}`;

console.log('Testing credentials with simple API call...');
console.log('URL:', url.replace(/api_key=[^&]+/, 'api_key=***').replace(/signature=[^&]+/, 'signature=***'));
console.log('\nQuery string for signature:', queryString);
console.log('Signature:', signature);
console.log('\nMaking request...\n');

https.get(url, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log('Response status:', res.statusCode);
    console.log('Response:', data);
    try {
      const json = JSON.parse(data);
      if (json.error) {
        console.log('\n❌ ERROR: Invalid credentials or API issue');
        console.log('Error message:', json.error.message || json.error);
      } else {
        console.log('\n✅ SUCCESS: Credentials are valid!');
        console.log('Found', json.resources?.length || 0, 'resources');
      }
    } catch (e) {
      console.log('Response is not JSON:', data);
    }
  });
}).on('error', (err) => {
  console.error('Request error:', err.message);
});
