// Rebuild the portable HTML without a package install.
const fs = require('node:fs');
const read = name => fs.readFileSync('src/'+name,'utf8');
const js = ['emotion','perception','memory','affect','engine','example','icons','art','app','graph','panels','feelings','analysis-ui','memory-ui','workshop','plans','audit','events'].map(n=>read(n+'.js')).join('\n');
const page = read('shell.html').replace('/*CSS*/',()=>read('style.css')+'\n'+read('feelings.css')+'\n'+read('analysis-ui.css')+'\n'+read('memory-ui.css')+'\n'+read('workshop.css')).replace('/*JS*/',()=>js);
if (process.argv.includes('--check')) {
  if (fs.readFileSync('index.html','utf8') !== page) throw Error('Run node build.cjs');
} else fs.writeFileSync('index.html',page);
