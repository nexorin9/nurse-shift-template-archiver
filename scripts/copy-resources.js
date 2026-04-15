const fs = require('fs-extra');
const path = require('path');

const projectRoot = path.join(__dirname, '..');

// Copy templates directory to dist/
const templatesSrc = path.join(projectRoot, 'templates');
const templatesDest = path.join(projectRoot, 'dist', 'templates');

fs.copySync(templatesSrc, templatesDest);
console.log('Copied templates/ to dist/templates/');

// Copy buymeacoffee.png to dist/
const buymeacoffeeSrc = path.join(projectRoot, 'buymeacoffee.png');
const buymeacoffeeDest = path.join(projectRoot, 'dist', 'buymeacoffee.png');

fs.copySync(buymeacoffeeSrc, buymeacoffeeDest);
console.log('Copied buymeacoffee.png to dist/');

// Copy data/examples to dist/ (for demo purposes)
const examplesSrc = path.join(projectRoot, 'data', 'examples');
const examplesDest = path.join(projectRoot, 'dist', 'data', 'examples');

if (fs.existsSync(examplesSrc)) {
  fs.copySync(examplesSrc, examplesDest);
  console.log('Copied data/examples/ to dist/data/examples/');
}

console.log('Resource copying complete');