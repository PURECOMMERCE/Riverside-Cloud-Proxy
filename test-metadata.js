const crypto = require('crypto');

const CLOUDINARY_CLOUD_NAME = 'die3uggzi';
const CLOUDINARY_API_KEY = '274246841298131';
const CLOUDINARY_API_SECRET = 'c-02pd90RKdgOfLogl6tsb_fXp8';

// Test fetching a specific image with context
const publicId = 'PSX_20251218_185929_ky5ye9';

// Create Basic Auth header
const authString = Buffer.from(`${CLOUDINARY_API_KEY}:${CLOUDINARY_API_SECRET}`).toString('base64');

// Test 1: List resources with asset_folder
console.log('=== Test 1: List resources ===');
const url1 = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image/upload?max_results=10&asset_folder=Prize_Giving_2025`;

fetch(url1, {
  headers: {
    'Authorization': `Basic ${authString}`
  }
})
  .then(res => res.json())
  .then(data => {
    const image = data.resources?.find(r => r.public_id === publicId);
    if (image) {
      console.log('\n=== Found image ===');
      console.log('Public ID:', image.public_id);
      console.log('Context:', JSON.stringify(image.context, null, 2));
      console.log('Full image data:', JSON.stringify(image, null, 2));
    } else {
      console.log('Image not found in results');
    }
    
    // Test 2: Get specific resource details
    console.log('\n=== Test 2: Get specific resource ===');
    const url2 = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image/upload/${publicId}`;
    
    return fetch(url2, {
      headers: {
        'Authorization': `Basic ${authString}`
      }
    });
  })
  .then(res => res.json())
  .then(data => {
    console.log('\n=== Specific resource response ===');
    console.log('Context:', JSON.stringify(data.context, null, 2));
    console.log('Full data:', JSON.stringify(data, null, 2));
  })
  .catch(err => {
    console.error('Error:', err.message);
  });
