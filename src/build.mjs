// 把 src/ 下的 GLSL / 星云叠层脚本内联进 page.html，输出单文件成品 ../index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '..');
const outFile = path.join(outDir, 'index.html');

const read = (name) => fs.readFileSync(path.join(here, name), 'utf8').replace(/\r\n/g, '\n').trim();

const poster = name => 'data:image/webp;base64,' + fs.readFileSync(path.join(here, name + '.webp')).toString('base64');
const parts = {
  '@@LAND@@': poster('land'),
  '@@PORT@@': poster('port'),
  '@@VERT@@': read('vert.glsl'),
  '@@SCENE_FRAG@@': read('scene.frag'),
  '@@BOKEH_FRAG@@': read('bokeh.frag'),
  '@@REFINE_FRAG@@': read('refine.frag'),
  '@@COMPOSITE_FRAG@@': read('composite.frag')
};

// 远景雪山贴图（src/mountain.png：草图裁切带 + 真实山脊 alpha 蒙版）内联成 data URI，保持成品单文件
const mountainPng = fs.readFileSync(path.join(here, 'mountain.png'));
parts['@@MOUNTAIN_TEX@@'] = 'data:image/png;base64,' + mountainPng.toString('base64');

// 首屏上半区的星云叠层脚本（自带 GLSL 字符串，允许反引号与 ${}，单独注入不做模板检查）
const starfieldJs = read('starfield.js');

let page = read('page.html');
for (const [token, code] of Object.entries(parts)) {
  if (code.includes('`') || code.includes('${')) {
    throw new Error(`${token} 含有会破坏 JS 模板字符串的字符`);
  }
  if (!page.includes(token)) throw new Error(`模板缺少占位符 ${token}`);
  page = page.replace(token, code);
}
if (!page.includes('@@STARFIELD_JS@@')) throw new Error('模板缺少占位符 @@STARFIELD_JS@@');
page = page.replace('@@STARFIELD_JS@@', () => starfieldJs);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outFile, page, 'utf8');
const kb = (Buffer.byteLength(page, 'utf8') / 1024).toFixed(1);
console.log(`built ${outFile} (${kb} KB)`);