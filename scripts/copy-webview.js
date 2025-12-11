const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, '..', 'src', 'webview', 'ui');
const outDir = path.join(__dirname, '..', 'out', 'webview', 'ui');

// Create output directory if it doesn't exist
fs.mkdirSync(outDir, { recursive: true });

// Copy files
const files = ['index.html', 'script.js', 'styles.css'];
files.forEach(file => {
  const srcFile = path.join(srcDir, file);
  const outFile = path.join(outDir, file);
  fs.copyFileSync(srcFile, outFile);
  console.log(`Copied ${file} to out/webview/ui/`);
});

