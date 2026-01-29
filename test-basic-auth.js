const crypto = require('crypto');

const CLOUDINARY_CLOUD_NAME = 'die3uggzi';
const CLOUDINARY_API_KEY = '274246841298131';
const CLOUDINARY_API_SECRET = 'c-02pd90RKdgOfLogl6tsb_fXp8';

// Test with Basic Auth instead of signature
console.log('=== Testing with Basic Auth ===');

const timestamp = Math.round(Date.now() / 1000);
const params = {
  max_results: 10,
  type: 'upload'
};

const queryString = Object.keys(params).sort().map(k => `${k}=${encodeURIComponent(params[k])}`).join('&');
const url = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image?${queryString}`;

console.log('URL:', url);
console.log('Using Basic Auth with API Key:', CLOUDINARY_API_KEY);

// Create Basic Auth header
const authString = Buffer.from(`${CLOUDINARY_API_KEY}:${CLOUDINARY_API_SECRET}`).toString('base64');

fetch(url, {
  headers: {
    'Authorization': `Basic ${authString}`
  }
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
    }
  })
  .catch(err => console.error('Request failed:', err.message));
