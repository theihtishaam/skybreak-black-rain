'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const output = path.join(__dirname, 'out');
fs.mkdirSync(output, {recursive: true});
const html = read('index.html')
  .replace('<link rel="stylesheet" href="arena.css">', () => '<style>\n' + read('arena.css') + '\n</style>')
  .replace(/<script src="([a-zA-Z0-9./-]+)"><\/script>/g, (_, name) => {
    const license = name.includes('vendor') ? '/*\n' + read('vendor/THREE-LICENSE.txt') + '*/\n' : '';
    return '<script>\n' + license + read(name).replace("'platform.webp'",()=>"'data:image/webp;base64,"+fs.readFileSync(path.join(__dirname,'platform.webp')).toString('base64')+"'").replace(/<\/script/gi, '<\\/script') + '\n</script>';
  });
if (/<script src=|<link rel="stylesheet"/.test(html)) throw Error('Unbundled runtime dependency');
const launch = path.join(output, 'Black-Rain.html');
fs.writeFileSync(launch, html);
const booth = html.replace('<body data-screen="home">','<body data-event data-screen="home">');
if (booth === html) throw Error('Missing event entry point');
fs.writeFileSync(path.join(output, 'Black-Rain-Booth.html'), booth);
console.log('Built', launch, '(' + Buffer.byteLength(html) + ' bytes)');
