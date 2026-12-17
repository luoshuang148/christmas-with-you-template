# Christmas With You · 与你的圣诞

点亮圣诞树，打开相框，翻到最后一张看烟花和祝福。模板自带音乐、8 个空相框和通用文案，默认免密。服务只监听本机 `127.0.0.1`。

## 本机运行

点击 GitHub 的 **Use this template** 创建自己的仓库，下载到电脑，在项目根目录打开终端。建议使用 Node.js 24 或更高版本。

```sh
npm ci
npm run build
npm run preview
```

打开 [本机页面](http://127.0.0.1:4173/)。按 Ctrl+C 停止服务。后续直接运行 `npm run preview` 即可。

## 换照片和祝福

以下命令适用于 macOS、Linux 的 zsh 或 bash。首次使用时，在仓库外新建相册并复制占位清单。

```sh
mkdir "$HOME/christmas-album" && cp public/sample/album.json "$HOME/christmas-album/"
```

把照片放进这个新目录，用文本编辑器修改其中的 `album.json`。请保留仓库里的空白示例，避免照片和私人文字被提交或打包。

- `wish` 是烟花祝福，用 `\n` 换行。清空它可跳过祝福页。
- `memories` 按播放顺序保留 1 至 12 项，每项的 `id` 唯一。修改 `title`、`caption` 和图片描述 `alt`。
- 把一项的 `thumbKey` 和 `displayKey` 都从 `blank` 改成同一个文件名，例如 `snow.jpg`。也可给前者指定单独的缩略图。文件名只用英文字母、数字、短横线或下划线，扩展名用小写 jpg、jpeg、png 或 webp。将 `width` 和 `height` 改为照片实际像素宽高。

每次新开终端都要重新指定相册。修改照片或文案后刷新页面即可。

```sh
export CHRISTMAS_CONTENT="$HOME/christmas-album"
npm run preview
```

## 可选的四位数字密码

先停止服务，在同一个终端运行以下命令。输入四位数字后按回车，输入时不会显示数字。

```sh
export CHRISTMAS_CONTENT="$HOME/christmas-album"
(read -rs pin && printf '%s' "$pin" | node set-pin.mjs)
npm run preview
```

启动时确认终端显示“相册已设密码”。解锁前只显示空相框。连续输错五次暂停十五分钟，会话最长三十分钟，可随时点锁按钮上锁。

密码校验文件为外部相册里的隐藏文件 `.access`。关闭服务后，删除该文件再启动即可恢复免密。要改密码，删除后重新设置。密码只控制网页访问，磁盘上的照片仍是普通文件。

## 开发

`npm run dev` 仅使用仓库内的空白示例。改动源码后运行 `npm run typecheck`、`npm test` 和 `npm run build`。字体和依赖许可见 [Wen](public/Wen-OFL.txt)、[Vibes](public/Vibes-OFL.txt) 和 [第三方声明](public/THIRD-PARTY-NOTICES.txt)。
