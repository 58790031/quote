# 报价单生成系统 · GitHub Pages 静态版

这是报价单系统的纯静态版本，不需要服务器、PowerShell、Excel 或 Windows，适合直接部署到 GitHub Pages，用手机或电脑浏览器使用。

与本地 Excel 版的区别：

- 不再运行 Excel，也不会生成或填写 xlsx 文件。
- 报价单打印页由浏览器根据模板版式生成，再通过浏览器打印为矢量 PDF。
- 打印页和前端资源中包含公司 Logo、印章，产品参考价格也写在前端产品库中。部署到公开的 GitHub Pages 后，这些内容都可以被访问者下载。

填写页面本身保持无品牌界面；公司抬头、Logo 和印章只出现在报价单打印页及导出的 PDF 中。

## 预览

![填写页面](preview/界面预览.png)

![打印页](preview/打印页预览.png)

示例 PDF：[preview/报价单示例.pdf](preview/报价单示例.pdf)

## 目录结构

```text
报价单生成系统-静态版/
├─ index.html                 报价单填写页面
├─ quote.html                 报价单打印页
├─ css/
│  ├─ app.css                 填写页面样式
│  └─ quote.css               A4 横向报价单样式
├─ js/
│  ├─ app.js                  表单、产品交互、校验和页面跳转
│  ├─ quote.js                打印页数据渲染
│  └─ products.js             产品库（由构建脚本生成）
├─ assets/
│  ├─ logo.png                公司 Logo
│  └─ seal.png                已去白底的印章
├─ preview/
│  ├─ 界面预览.png
│  ├─ 界面预览_手机.png
│  ├─ 打印页预览.png
│  └─ 报价单示例.pdf
├─ tools/
│  └─ build_products.py       更新产品库的脚本
├─ .nojekyll                  避免 GitHub Pages 走 Jekyll
├─ robots.txt                 禁止搜索引擎抓取
└─ README.md
```

## 部署到 GitHub Pages

### 方式一：通过 GitHub 网页上传

1. 在 GitHub 新建一个仓库。建议使用英文仓库名，例如 `quotation-system`。
2. 将本目录下的所有文件和文件夹上传到仓库根目录，保持目录结构不变。`.nojekyll` 也要一并上传。
3. 打开仓库的 **Settings → Pages**。
4. 在 **Build and deployment** 中选择：
   - Source：`Deploy from a branch`
   - Branch：`main`，目录选择 `/ (root)`
5. 点击保存，等待 Pages 构建完成。
6. 页面地址通常是：

   ```text
   https://<你的 GitHub 用户名>.github.io/<仓库名>/
   ```

如果使用已有仓库，也可以把本目录全部内容放进仓库的 `docs/` 目录，然后把 Pages 的来源设置为 `main` 分支的 `/docs`。所有路径都是相对路径，放在子目录下也能正常工作。

### 方式二：通过 Git 命令行

在本目录打开终端：

```powershell
git init
git add .
git commit -m "Initial static deployment"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

然后在仓库的 **Settings → Pages** 中按上面的步骤选择 `main` 分支的根目录。

### 访问控制提醒

这是一个公开的静态站点，没有登录功能。任何拿到链接的人都能打开页面、查看产品最低价/指导价，并下载 Logo、印章等文件。GitHub Pages 也没有内置的登录保护。

如果以后需要限制访问，需要在 GitHub Pages 外增加访问控制，例如 Cloudflare Access、带身份验证的反向代理，或使用企业的私有 Pages 套餐。`robots.txt` 和页面中的 `noindex` 只能减少被搜索引擎发现的机会，不能阻止直接访问。

请只把本目录上传到公开仓库；不要把本地 Excel 版的 `数据库` 目录、报价模板 xlsx、`server.ps1` 或旧版 samples 一并上传，它们不是静态版运行所需的内容。

## 手机使用步骤

1. 在手机浏览器打开部署后的 GitHub Pages 地址。
2. 填写客户信息，增加并选择产品；内部型号、内部规格会自动带出，外部型号、外部规格可以修改。
3. 点击“生成报价单打印页”，会打开报价单打印页。
4. 在打印页点击“打印 / 保存为 PDF”。
5. 在系统打印窗口中：
   - 纸张大小选择 A4 / A4 横向；
   - 缩放选择 100%；
   - 关闭浏览器添加的“页眉和页脚”；
   - 选择“存储为 PDF / Save as PDF”。
6. 在 iPhone 上，如果没有直接的“存储为 PDF”选项，可以在打印预览中点击“分享”或“存储到文件”。
7. 打印完成后点击“返回修改”，会回到填写页面并恢复之前的内容。

注意：手机浏览器可能自动按“适合页面”缩放。如果打印结果被缩小或变成纵向，请在打印设置中手动改为 A4 横向、缩放 100%。

## 页面行为与数据

- 填写内容保存在当前浏览器标签页的 `sessionStorage` 中，刷新页面或“返回修改”会自动恢复，不会上传到服务器。
- 关闭标签页后，未完成的填写内容和打印数据会被清除。
- “清空重填”会清除当前会话的草稿。
- 点击“生成报价单打印页”后会在同一标签页打开打印页，可以通过“返回修改”恢复表单。
- 在地址后加 `?demo=1` 可以加载演示数据。
- 打印页的浏览器标题会设置为类似 `JC-BJ-20261216001_客户单位_报价单`，浏览器“存储为 PDF”时通常会把它作为默认文件名。

## 关于打印版式

打印页按原报价单模板的视觉版式实现：

- A4 横向页面，公司抬头、Logo、印章、标题、九列表格、合计行、条款和客户信息块。
- 使用内联的品牌 Logo 和透明底印章。
- 表格列宽、行高、字体大小和边框按原模板比例设计。
- 产品名称、型号、规格、备注较长时会自动换行。
- 多页时表头和公司抬头会重复（已在 Chromium 打印输出中验证）。

这个版本不是在 Excel 中填写模板，因此以下差异需要知悉：

- 没有 xlsx 输出文件；
- 最终字体取决于手机/电脑浏览器可用字体，中文可能显示为系统的等线、宋体替代字体；
- 不同浏览器、不同打印设置下的分页位置可能略有不同；
- 浏览器打印功能可能额外添加网址、日期、页码等页眉页脚，需要在打印设置中关闭。

## 更新产品库

产品数据在 `js/products.js` 中，由脚本从产品价格表生成。默认读取上级目录的：

```text
数据库\民品产品价格表【需同步更新】.xlsx
```

在本目录打开终端，安装 Python 3 与 openpyxl 后执行：

```powershell
python tools/build_products.py
```

也可以指定价格表路径：

```powershell
python tools/build_products.py "D:\报价资料\民品产品价格表【需同步更新】.xlsx"
```

脚本更新 `js/products.js` 后，把它提交并推送到 GitHub 即可。正常使用网站不需要运行 Python。

## 本地预览

在本目录执行：

```powershell
python -m http.server 8000
```

然后打开 `http://127.0.0.1:8000/`。建议通过 HTTP 预览而不是直接双击 `index.html`，以免浏览器对 `sessionStorage` 或打印页跳转的处理不一致。

## 与本地 Excel 版的关系

本地 Excel 版仍然保留，使用 PowerShell + Excel COM + Microsoft Print to PDF 生成原模板 PDF；本静态版完全独立，不依赖那些文件。

如果以后修改了报价模板的版式，本静态版不会自动同步，需要同步修改 `js/quote.js`、`css/quote.css` 以及品牌图片。
