# 霓虹空翼 · Neon Air Wing

原创 2D 街机飞行射击游戏。战机自动射击，击落敌机得分，避开敌机和弹幕。护盾耗尽时结算，本机最高分保存在当前浏览器。

- 手机或鼠标：按住战场拖动。游戏区域之外可正常滚动。
- 键盘：方向键或 WASD 移动，P 或 Esc 暂停和继续。
- 游戏切换到后台时自动暂停，音效默认关闭。

## 本地运行

使用 Node.js 24 和 Python 3。运行以下命令后访问 `http://localhost:3000/`。

```sh
npm ci
npm run build
python3 -m http.server 3000 --directory dist
```

## 自动测试

```sh
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:browser
```

浏览器测试覆盖桌面键盘和模拟手机触屏，在子路径中访问构建产物以验证 GitHub Pages 项目站点的资源加载。

## GitHub Pages

首次发布时，在公开仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。随后向 `main` 推送，或在 **Actions → Test and deploy to GitHub Pages** 手动运行一次。工作流先测试和构建，成功后发布 `dist/`。后续推送会自动部署。发布完成后可在工作流的 `github-pages` 环境查看站点网址。
