const crypto = require('crypto');

const CLOUDINARY_CLOUD_NAME = 'die3uggzi';
const CLOUDINARY_API_KEY = '729763621617319';
const CLOUDINARY_API_SECRET = '0YSawBSRLUOdKNZmjV8DyHIAtvk';

function generateSignature(params, apiSecret) {
  const sortedKeys = Object.keys(params).sort();
  const queryString = sortedKeys
    .map(key => `${key}=${params[key]}`)
    .join('&');
  const stringToSign = queryString + apiSecret;
  return crypto.createHash('sha1').update(stringToSign, 'utf8').digest('hex');
}

// Test 1: Simple list without folder filter
console.log('=== Test 1: Simple list (no folder) ===');
const timestamp1 = Math.round(Date.now() / 1000);
const params1 = {
  api_key: CLOUDINARY_API_KEY,
  max_results: 10,
  timestamp: timestamp1.toString(),
  type: 'upload'
};
const signature1 = generateSignature(params1, CLOUDINARY_API_SECRET);
const url1 = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image/upload?api_key=${CLOUDINARY_API_KEY}&timestamp=${timestamp1}&signature=${signature1}&max_results=10&type=upload`;

console.log('URL:', url1);
fetch(url1)
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      console.error('ERROR:', data.error);
    } else {
      console.log('SUCCESS! Found', data.resources?.length || 0, 'resources');
    }
    
    // Test 2: With asset_folder
    console.log('\n=== Test 2: With asset_folder ===');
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
    
    console.log('URL:', url2);
    return fetch(url2);
  })
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      console.error('ERROR:', data.error);
    } else {
      console.log('SUCCESS! Found', data.resources?.length || 0, 'resources');
    }
  })
  .catch(err => console.error('Request failed:', err.message));
