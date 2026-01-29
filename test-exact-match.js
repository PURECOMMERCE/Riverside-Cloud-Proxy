const crypto = require('crypto');

const CLOUDINARY_CLOUD_NAME = 'die3uggzi';
const CLOUDINARY_API_KEY = '274246841298131';
const CLOUDINARY_API_SECRET = 'c-02pd90RKdgOfLogl6tsb_fXp8';

function generateSignature(params, apiSecret) {
  // Sort parameters alphabetically
  const sortedKeys = Object.keys(params).sort();
  
  // Build query string - values should NOT be URL-encoded for signature
  const queryString = sortedKeys
    .map(key => {
      const value = params[key];
      if (Array.isArray(value)) {
        return value.map(v => `${key}[]=${v}`).join('&');
      }
      return `${key}=${value}`;
    })
    .join('&');
  
  // Append API secret
  const stringToSign = queryString + apiSecret;
  
  console.log('=== Signature Generation ===');
  console.log('Parameters:', JSON.stringify(params, null, 2));
  console.log('Query string (for signature):', queryString);
  console.log('String to sign (masked):', stringToSign.replace(apiSecret, '***SECRET***'));
  console.log('API Secret length:', apiSecret.length);
  console.log('API Secret first 5 chars:', apiSecret.substring(0, 5));
  console.log('API Secret last 5 chars:', apiSecret.substring(apiSecret.length - 5));
  
  // Generate SHA-1 hash
  const signature = crypto.createHash('sha1').update(stringToSign, 'utf8').digest('hex');
  
  console.log('Generated signature:', signature);
  console.log('');
  
  return signature;
}

// Test 1: Simple list
console.log('=== TEST 1: Simple list (no filters) ===');
const timestamp1 = Math.round(Date.now() / 1000);
const params1 = {
  api_key: CLOUDINARY_API_KEY,
  max_results: 10,
  timestamp: timestamp1.toString(),
  type: 'upload'
};
const signature1 = generateSignature(params1, CLOUDINARY_API_SECRET);

// Build URL with properly encoded parameters
const sortedParams1 = Object.keys(params1).sort().map(k => `${k}=${encodeURIComponent(params1[k])}`).join('&');
const url1 = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image?${sortedParams1}&signature=${signature1}`;

console.log('API URL:', url1);
console.log('');

fetch(url1)
  .then(res => {
    console.log('Response status:', res.status);
    return res.json();
  })
  .then(data => {
    if (data.error) {
      console.error('ERROR:', JSON.stringify(data, null, 2));
    } else {
      console.log('SUCCESS! Found', data.resources?.length || 0, 'resources');
      if (data.resources && data.resources.length > 0) {
        console.log('Sample resource:', {
          public_id: data.resources[0].public_id,
          asset_folder: data.resources[0].asset_folder
        });
      }
    }
    
    // Test 2: With asset_folder
    console.log('\n=== TEST 2: With asset_folder filter ===');
    const timestamp2 = Math.round(Date.now() / 1000);
    const params2 = {
      api_key: CLOUDINARY_API_KEY,
      asset_folder: 'Prize_Giving_2025',
      max_results: 10,
      timestamp: timestamp2.toString(),
      type: 'upload'
    };
    const signature2 = generateSignature(params2, CLOUDINARY_API_SECRET);
    const sortedParams2 = Object.keys(params2).sort().map(k => `${k}=${encodeURIComponent(params2[k])}`).join('&');
    const url2 = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image?${sortedParams2}&signature=${signature2}`;
    
    console.log('API URL:', url2);
    console.log('');
    
    return fetch(url2);
  })
  .then(res => {
    console.log('Response status:', res.status);
    return res.json();
  })
  .then(data => {
    if (data.error) {
      console.error('ERROR:', JSON.stringify(data, null, 2));
    } else {
      console.log('SUCCESS! Found', data.resources?.length || 0, 'resources');
      if (data.resources && data.resources.length > 0) {
        console.log('Sample resources:');
        data.resources.slice(0, 3).forEach(r => {
          console.log(`  - ${r.public_id} (folder: ${r.asset_folder || 'none'})`);
        });
      }
    }
  })
  .catch(err => {
    console.error('Request failed:', err.message);
    console.error(err.stack);
  });
