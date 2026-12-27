const fs = require('node:fs');
const path = require('node:path');
const lucide = require('lucide');
const root = path.join(__dirname,'..');
const app = path.join(root, 'app');
fs.mkdirSync(path.join(app,'fonts'), {recursive:true});
fs.mkdirSync(path.join(app,'licenses'), {recursive:true});
const copy = (file, dest) => fs.copyFileSync(file, path.join(app, dest));
let css = '';
for (const [family, weights] of Object.entries({
  'barlow-condensed':['800-italic','700'],
  'be-vietnam-pro':['400','500','600','700','800']
})) {
  const dir = path.join(root, 'node_modules', '@fontsource', family);
  copy(path.join(dir,'LICENSE'), 'licenses/' + family + '.txt');
  for (const weight of weights) {
    css += fs.readFileSync(path.join(dir, weight+'.css'), 'utf8').replaceAll('./files/', './fonts/');
  }
  for (const [,file] of css.matchAll(/fonts\/([^)]*)\)/g)) {
    if (file.startsWith(family)) copy(path.join(dir,'files',file),'fonts/'+file);
  }
}
fs.writeFileSync(path.join(app,'fonts.css'), css);
copy(path.join(root,'node_modules','lucide','LICENSE'),'licenses/lucide.txt');
copy(path.join(root,'windows','AramHex-LICENSE.txt'),'licenses/aramhex.txt');
const names = ('Swords Trophy Layers3 Combine Crosshair Hexagon Sparkles PictureInPicture2 Settings '+
  'BookOpen CircleHelp CirclePower ArrowLeft ArrowRight ArrowRightLeft ArrowUpRight Star Search Shuffle '+
  'Slash Minus Plus X Check Shield Zap Target RotateCcw ChevronDown ChevronUp ChevronRight ChevronLeft '+
  'Scale ChartNoAxesColumn ChartNoAxesCombined Camera ScanLine Clipboard Copy Info ImagePlus '+
  'Expand Shrink ExternalLink CheckCheck MoreHorizontal Boxes ShieldHalf Bolt Sword WandSparkles '+
  'CirclePlus CircleX Keyboard Tag Crown Gem Gamepad2 Monitor Play CircleCheck Flame MousePointer2 '+
  'BadgeInfo Filter Maximize2 Minimize2 Pin PinOff ListFilter Command Upload Eye Users History Award '+
  'CircleDot Dices RefreshCw ArrowUpDown ChartColumnIncreasing Hand HeartHandshake Footprints Contrast Download').split(' ');
const icons = {};
for (const name of names) {
  if (!lucide[name]) throw Error(name);
  icons[name] = lucide[name].map(([tag, attrs])=>{
    const props = Object.entries(attrs).map(([a,v])=>a+'="'+v+'"').join(' ');
    return '<'+tag+' '+props+'/>';
  }).join('');
}
fs.writeFileSync(path.join(app, 'icons.js'), 'globalThis.ICONS = '+JSON.stringify(icons)+';\n');
