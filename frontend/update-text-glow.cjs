const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else {
      results.push(file);
    }
  });
  return results;
}

const files = walk('./src').filter(f => f.endsWith('.jsx'));

files.forEach(f => {
  let content = fs.readFileSync(f, 'utf8');
  let original = content;

  content = content.replace(/color:\s*['"]hsl\([^)]+\)['"]/g, "color: '#ff5e00', textShadow: '0 0 15px rgba(255,94,0,0.6)'");
  
  if (content !== original) {
    fs.writeFileSync(f, content, 'utf8');
    console.log('Updated text glow in', f);
  }
});
