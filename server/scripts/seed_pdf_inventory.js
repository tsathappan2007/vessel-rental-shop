const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Inventory = require('../models/Inventory.model');

const pdfItems = [
  // Column 1 (Left Column)
  { name: 'அ. இட்லி சட்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'அ. வட்ட சட்டி பெரியது', totalStock: 10, pricePerUnit: 0 },
  { name: 'அ. வட்ட சட்டி மீடியம்', totalStock: 10, pricePerUnit: 0 },
  { name: 'அ. மூடி தாம்பாளம்', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. போனி அண்டா', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. சாத சட்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. சாத பிளேட்', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. வாளி', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. கரண்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. பேசன்', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. ஜக்', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. கைபிடி கப்', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. காபிகேன்', totalStock: 10, pricePerUnit: 0 },
  { name: 'அ. வால்கப்', totalStock: 10, pricePerUnit: 0 },
  { name: 'குண்டு இருப்பு சட்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'அல்வா சட்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'அல்வா டிரே', totalStock: 10, pricePerUnit: 0 },
  { name: 'பணியார இருப்பு சட்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'அரிகரண்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'துடுப்பு', totalStock: 10, pricePerUnit: 0 },
  { name: 'புள்ளி துடுப்பு', totalStock: 10, pricePerUnit: 0 },
  { name: 'அ.வங்காளங்கரண்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'அஞ்சறைபெட்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'அருவாமனை', totalStock: 10, pricePerUnit: 0 },
  { name: 'தேங்காய்திருகி', totalStock: 10, pricePerUnit: 0 },
  { name: 'எலைவாளி', totalStock: 10, pricePerUnit: 0 },
  { name: 'இரட்டை அடுப்பு', totalStock: 10, pricePerUnit: 0 },
  { name: 'ஒத்தை அடுப்பு', totalStock: 10, pricePerUnit: 0 },

  // Column 2 (Right Column)
  { name: 'தோசைகல் அடுப்பு', totalStock: 10, pricePerUnit: 0 },
  { name: 'தோசை கரண்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. தோசை டவரா', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. ஹாட்பாக்ஸ்', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. மூடி அண்டா', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. டிபன் கேரியர்', totalStock: 10, pricePerUnit: 0 },
  { name: 'பி. போனி அண்டா', totalStock: 10, pricePerUnit: 0 },
  { name: 'பி. காபி பில்டர் செட்', totalStock: 10, pricePerUnit: 0 },
  { name: 'இடியாப்ப கட்டை', totalStock: 10, pricePerUnit: 0 },
  { name: 'பூரி குழவி', totalStock: 10, pricePerUnit: 0 },
  { name: 'மினி இட்லி சட்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'குழிபணியார சட்டி', totalStock: 10, pricePerUnit: 0 },
  { name: 'கருது கம்பி', totalStock: 10, pricePerUnit: 0 },
  { name: 'கம்பி அடுப்பு', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. வடி கூடை', totalStock: 10, pricePerUnit: 0 },
  { name: 'கிரைண்டர்', totalStock: 10, pricePerUnit: 0 },
  { name: 'மிக்ஸி', totalStock: 10, pricePerUnit: 0 },
  { name: 'ஸ்டாண்டிங் ஃபேன்', totalStock: 10, pricePerUnit: 0 },
  { name: 'ஸ்விட்ச் பாக்ஸ்', totalStock: 10, pricePerUnit: 0 },
  { name: 'சமுக்காளம்', totalStock: 10, pricePerUnit: 0 },
  { name: 'தலகாணி', totalStock: 10, pricePerUnit: 0 },
  { name: 'பிளாஸ்டிக் டிரம்', totalStock: 10, pricePerUnit: 0 },
  { name: 'கேஸ் சிலிண்டர் (பெ)', totalStock: 10, pricePerUnit: 0 },
  { name: 'சி. டைனிங் டேபிள்', totalStock: 10, pricePerUnit: 0 },
  { name: 'பிளாஸ்டிக் சேர்', totalStock: 10, pricePerUnit: 0 },
  { name: 'பிளாஸ்டிக் கைபிடி சேர்', totalStock: 10, pricePerUnit: 0 },
];

async function run() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is missing in environment or server/.env');
    }
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB successfully.');

    let insertedCount = 0;
    let skippedCount = 0;

    for (const item of pdfItems) {
      const existing = await Inventory.findOne({ name: item.name });
      if (existing) {
        skippedCount++;
      } else {
        await Inventory.create({
          name: item.name,
          totalStock: item.totalStock,
          pricePerUnit: item.pricePerUnit,
          alertThreshold: 20,
          externalVendor: '',
          isActive: true,
        });
        insertedCount++;
      }
    }

    console.log(`Inventory update complete!`);
    console.log(`Total PDF items processed: ${pdfItems.length}`);
    console.log(`Newly inserted: ${insertedCount}`);
    console.log(`Already existed (skipped): ${skippedCount}`);

    process.exit(0);
  } catch (err) {
    console.error('Error seeding PDF inventory:', err);
    process.exit(1);
  }
}

run();
