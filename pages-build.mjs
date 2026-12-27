// Cloudflare Pages 构建入口（npm run build）
// 本项目是「成品单文件」index.html（GLSL / 贴图 / 星云叠层脚本都已内联），不需要打包；
// 这里只把要发布的静态文件复制到 dist/，兼容 Cloudflare 默认的「输出目录 = dist」设置。
// 如果 Cloudflare 里的输出目录填的是根目录 /，根目录本身也有 index.html，同样可以直接用。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const name of ['index.html', 'preview.png', 'preview-mobile.png']) {
  fs.copyFileSync(path.join(root, name), path.join(dist, name));
}

console.log('[pages-build] dist/ <- index.html, preview.png, preview-mobile.png');