#!/usr/bin/env node
/*
  Generates src/assets/Avatar.js from public/Avatars/*.png

  - AVATARS: array of public paths like "/Avatars/filename.png"
  - AVATAR_NAMES: array of names derived from filenames; you can edit these manually later
*/
const fs = require('fs');
const path = require('path');

const projectRoot = path.join(__dirname, '..');
const avatarsDir = path.join(projectRoot, 'public', 'Avatars');
const outputFile = path.join(projectRoot, 'src', 'assets', 'Avatar.js');

function toTitleCase(name) {
  return name
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function main() {
  if (!fs.existsSync(avatarsDir)) {
    console.error(`Avatars directory not found: ${avatarsDir}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(avatarsDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.png'))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

  const avatarPaths = files.map((f) => `/Avatars/${f}`);
  const defaultNames = files.map((f) => toTitleCase(path.basename(f, path.extname(f))));

  const fileHeader = `// AUTO-GENERATED FILE. Do not edit AVATARS manually.\n// Run: npm run generate:avatars\n//\n// You MAY edit AVATAR_NAMES below to customize the display names.\n`;

  const content = `${fileHeader}
export const AVATARS = ${JSON.stringify(avatarPaths, null, 2)};

// You can edit the names below to customize how each avatar is labeled in the UI
export const AVATAR_NAMES = ${JSON.stringify(defaultNames, null, 2)};
`;

  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  fs.writeFileSync(outputFile, content, 'utf8');
  console.log(`Generated ${path.relative(projectRoot, outputFile)} with ${files.length} avatars.`);
}

main();


