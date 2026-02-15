const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const srcDir = path.join(root, 'newsection')
const destDir = path.join(root, 'public', 'newsection')

if (!fs.existsSync(srcDir)) {
  console.warn('scripts/copy-newsection: newsection/ folder not found, skipping.')
  process.exit(0)
}

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true })
}

const copies = [
  { src: 'niche&location.webp', dest: 'niche-location.webp' },
  { src: 'ai-filter.webp', dest: 'ai-filter.webp' },
  { src: 'save-leads.webp', dest: 'save-leads.webp' },
  { src: 'outreach-tracker.webp', dest: 'outreach-tracker.webp' },
]

for (const { src, dest } of copies) {
  const srcPath = path.join(srcDir, src)
  const destPath = path.join(destDir, dest)
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath)
    console.log('scripts/copy-newsection: copied', src, '->', dest)
  }
}

// rejected-leads.webp for "Not Every Lead" section -> public root
const rejectedSrc = path.join(srcDir, 'rejected-leads.webp')
const rejectedDest = path.join(root, 'public', 'rejected-leads.webp')
if (fs.existsSync(rejectedSrc)) {
  fs.copyFileSync(rejectedSrc, rejectedDest)
  console.log('scripts/copy-newsection: copied rejected-leads.webp -> public/')
}

// 3images for features-11 section -> public/ (same as other assets)
const threeImagesDir = path.join(root, '3images')
const publicDir = path.join(root, 'public')
if (fs.existsSync(threeImagesDir)) {
  const threeFiles = ['monetization.webp', 'insights.webp', 'trending.webp']
  threeFiles.forEach((name) => {
    const src = path.join(threeImagesDir, name)
    const dest = path.join(publicDir, name)
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest)
      console.log('scripts/copy-newsection: copied', name, '-> public/')
    }
  })
}
