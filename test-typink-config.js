// Quick test to see typink's network configuration
const { paseoAssetHub, paseo } = require('typink');

console.log('Paseo Asset Hub config:', JSON.stringify(paseoAssetHub, null, 2));
console.log('\nPaseo config:', JSON.stringify(paseo, null, 2));
