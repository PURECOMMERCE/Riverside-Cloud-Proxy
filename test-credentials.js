const crypto = require('crypto');

// Test credentials (replace with actual values from Heroku)
const CLOUDINARY_CLOUD_NAME = 'die3uggzi';
const CLOUDINARY_API_KEY = '729763621617319';
const CLOUDINARY_API_SECRET = '0YSawBSRLUOdKNZmjV8DyHIAtvk';

function generateSignature(params, apiSecret) {
  // Sort parameters alphabetically
  const sortedKeys = Object.keys(params).sort();
  
  // Build query string from sorted parameters
  const queryString = sortedKeys
    .map(key => `${key}=${params[key]}`)
    .join('&');
  
  // Append API secret
  const stringToSign = queryString + apiSecret;
  
  console.log('String to sign:', stringToSign);
  console.log('API Secret length:', apiSecret.length);
  console.log('API Secret (hex):', Buffer.from(apiSecret).toString('hex'));
  
  // Generate SHA-1 hash
  const signature = crypto.createHash('sha1').update(stringToSign).digest('hex');
  
  return signature;
}

// Test with a simple API call
const timestamp = Math.round(Date.now() / 1000);
const params = {
  api_key: CLOUDINARY_API_KEY,
  max_results: 10,
  timestamp: timestamp.toString(),
  type: 'upload'
};

const signature = generateSignature(params, CLOUDINARY_API_SECRET);
console.log('\nGenerated signature:', signature);

// Build the API URL
const apiUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/resources/image/upload?api_key=${CLOUDINARY_API_KEY}&timestamp=${timestamp}&signature=${signature}&max_results=10`;

console.log('\nAPI URL:', apiUrl);
console.log('\nTesting API call...\n');

fetch(apiUrl)
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      console.error('ERROR:', data.error);
      console.error('Full response:', JSON.stringify(data, null, 2));
    } else {
      console.log('SUCCESS! Found', data.resources?.length || 0, 'resources');
    }
  })
  .catch(err => {
    console.error('Request failed:', err.message);
  });
