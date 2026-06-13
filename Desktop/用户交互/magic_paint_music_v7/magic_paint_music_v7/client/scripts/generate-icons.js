import fs from 'fs';
import path from 'path';

const smallPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwYABgkCnMHcUcAAAAASUVORK5CYII=';

const createIcon = (fileName) => {
  const pngBuffer = Buffer.from(smallPngBase64, 'base64');
  const filePath = path.join('public/icons', fileName);
  fs.writeFileSync(filePath, pngBuffer);
  console.log(`Created: ${filePath}`);
};

createIcon('icon-192x192.png');
createIcon('icon-512x512.png');

console.log('Icons generated successfully!');
