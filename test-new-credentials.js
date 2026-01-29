const crypto = require('crypto');

const CLOUDINARY_CLOUD_NAME = 'die3uggzi';
const CLOUDINARY_API_KEY = '274246841298131';
const CLOUDINARY_API_SECRET = 'c-02pd90RKdgOfLogl6tsb_fXp8';

function generateSignature(params, apiSecret) {
  const sortedKeys = Object.keys(params).sort();
  const queryString = sortedKeys
    .map(key => `${key}=${params[key]}`)
    .join('&');
  const stringToSign = queryString + apiSecret;
  console.log('String to sign (masked):', stringToSign.replace(apiSecret, '***SECRET***'));
  return crypto.createHash('sha1').update(stringToSign, 'utf8').digest('hex');
}

// Test simple list
console.log('=== Testing new credentials ===');
const timestamp = Math.round(Date.now() / 1000);
const params = {
  api_key: CLOUDINARY_API_KEY,
  max_results: 10,
  timestamp: timestamp.toString(),
  type: 'upload'
};
const signature = generateSignature(params, CLOUDINARY_API_SECRET);
const sortedParams = Object.keys(params).sort().map(k => `${k}=${encodeURIComponent(params[k])}`).join('&');
const url = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image?${sortedParams}&signature=${signature}`;

console.log('API Key:', CLOUDINARY_API_KEY);
console.log('API Secret length:', CLOUDINARY_API_SECRET.length);
console.log('Generated signature:', signature);
console.log('URL:', url);
console.log('\nTesting...\n');

fetch(url)
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      console.error('ERROR:', JSON.stringify(data, null, 2));
    } else {
      console.log('SUCCESS! Found', data.resources?.length || 0, 'resources');
      if (data.resources && data.resources.length > 0) {
        console.log('First resource:', data.resources[0].public_id);
      }
    }
  })
  .catch(err => console.error('Request failed:', err.message));
