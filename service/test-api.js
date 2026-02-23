require('dotenv').config();
const fetch = require('node-fetch');

async function testAPI() {
  try {
    const response = await fetch(`${process.env.API_URL}/api/bot/config`, {
      headers: {
        'x-api-key': process.env.BOT_API_KEY
      }
    });
    
    const data = await response.json();
    console.log('API funcionando:', data);
  } catch (error) {
    console.error('Error:', error);
  }
}

testAPI();