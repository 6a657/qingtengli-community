# 04 · 上线部署日志（Deploy Log）

> 结论先行：**站点已上公网，可交付。**
> 公网地址：**https://6a657.github.io/qingtengli-community/**
> 五个页面 + 全部 assets 实测均返回 **HTTP 200**（见第 5 节，真实请求记录）。
> 唯一未完成项：**手机 4G 实测** —— 开发环境没有手机，已在第 6 节明确标注「待甲方实测」，未伪造结论。
> Cloudflare 双活为加分项，待甲方手动操作，不阻塞交付（第 7 节）。

- 记录人：dev-deploy
- 实测时间：2026-11-27 18:00–18:10（本机时间，UTC+8）
- 站点形态：五页静态 H5（纯 HTML + CSS + JS，无框架、无构建步骤）

---

## 1. 仓库与公网地址

| 项 | 值 |
|---|---|
| 仓库地址 | https://github.com/6a657/qingtengli-community |
| 仓库可见性 | Public |
| 默认分支 | `main` |
| 公网 URL | **https://6a657.github.io/qingtengli-community/** |
| HTTPS | 已启用（`https_enforced: true`，GitHub 自动签发证书） |
| 站点所在目录 | 仓库内 `site/` 子目录 |

> 说明：仓库名 `qingtengli-community` 首次尝试即成功，未占用后缀。
> 仓库同时归档了 `docs/`、`design/` 过程资产，方便甲方后续换人接手。

---

## 2. GitHub Pages 配置（含一个必须知道的坑）

### 2.1 实际采用的方案

| 配置项 | 值 |
|---|---|
| Source | **GitHub Actions**（`build_type: workflow`） |
| 发布工作流 | `.github/workflows/deploy-pages.yml` |
| 产物目录 | `site/`（工作流里 `path: 'site'`） |
| 触发条件 | push 到 `main` 且 `site/**` 有变更；也可手动 `workflow_dispatch` |

查询命令与真实返回：

```powershell
gh api repos/6a657/qingtengli-community/pages
# {"html_url":"https://6a657.github.io/qingtengli-community/",
#  "build_type":"workflow","source":{"branch":"main","path":"/"},
#  "public":true,"https_enforced":true}
```

### 2.2 为什么没用「Settings → Pages 选目录」

GitHub Pages 的**分支发布（Deploy from a branch）只接受两种目录：`/`（仓库根）或 `/docs`**。站点在 `site/`，直接调用 API 会被拒：

```text
gh api -X POST repos/6a657/qingtengli-community/pages \
  -f 'source[branch]=main' -f 'source[path]=/site'
# HTTP 422: Invalid property /source/path: `/site` is not a possible value.
#           Must be one of the following: /, /docs.
```

有两条出路，我们选了两者中**不改动现有目录结构**的那条：

- 方案 A（未采用）：把 `site/` 内容整体搬到仓库根 → 会打乱仓库里 docs/design/site 的分层。
- **方案 B（已采用）**：保留 `site/`，用官方 Pages Actions 把 `site/` 作为产物发布。

选择方案 B 的关键原因：**产物根目录就是 `site/`**，所以页面里的 `./assets/app.css`、`./needs.html` 这类相对路径在 `https://6a657.github.io/qingtengli-community/` 这个子路径下能原样命中，**不需要 `<base>`、也不需要改任何页面里的引用**（第 5 节有实测证据）。

### 2.3 工作流内容

```yaml
name: Deploy site to GitHub Pages
on:
  push:
    branches: [main]
    paths: ['site/**', '.github/workflows/deploy-pages.yml']
  workflow_dispatch:
permissions: {contents: read, pages: write, id-token: write}
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: {name: github-pages, url: '${{ steps.deployment.outputs.page_url }}'}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with: {path: 'site'}
      - uses: actions/deploy-pages@v4
```

首次上线实测：run `45978128108`，**23 秒完成，结论 success**。

路径过滤也实测有效：只改 `docs/` 的那次推送（`ca811b8`）**没有触发**重新发布，
所以改文档不会白白重构一遍站点。

---

## 3. 部署与回滚步骤（给后来接手的人）

### 3.1 日常发版（改内容后）

```powershell
# 0) 仓库根目录
cd "C:\Users\YSF\Desktop\ai web"

# 1) 改动内容只有一个文件：site/content.js（文案、需求列表、机构信息、电话）
#    改完本地先双击 site/index.html 看一眼

# 2) 提交并推送
git add -A
git commit -m "content: 更新本周通知与需求"
git push origin main

# 3) 看部署是否成功
gh run list --repo 6a657/qingtengli-community --limit 3
```

推送后 GitHub Actions 自动重新发布，**实测约 20–30 秒生效**（第 8 节有实测数据）。

> 注意：本机 `git push origin main` 若报 `could not read Username` /
> `couldn't create signal pipe`，是当前沙箱环境里 git credential helper 起不来，
> 不是仓库问题。换一台正常电脑，或在 Git Bash 里 `gh auth login` 后即可正常 push。

### 3.2 手动重发（不动代码，只重新发布一次）

```powershell
gh workflow run deploy-pages.yml --repo 6a657/qingtengli-community --ref main
gh run list --repo 6a657/qingtengli-community --limit 1
```

或网页：仓库 → Actions → 「Deploy site to GitHub Pages」→ Run workflow。

### 3.3 回滚（内容改错了怎么退回去）

**方式 1：Revert（推荐，有审计痕迹，已实测可用）**

```powershell
git log --oneline -5                 # 找到要撤的那次提交，比如 5f43fac
git revert --no-edit 5f43fac         # 生成一条反向提交
git push origin main                 # 推送后自动重新发布
```

> 本文档写作过程中真的做了一次 revert 演练：先推一个带标记的 `robots.txt`
> 测生效时间，再用 `git revert` 撤回并推送，线上确认标记已消失
> （输出见第 8 节）。所以这条路径不是纸面流程。

网页操作同理：仓库 → Commits → 点开某次提交 → **Revert** → 建 PR → Merge。

**方式 2：切回旧版本（紧急、需要完全确定的状态）**

```powershell
git reset --hard <想回到的提交号>   # 只在本地
git push --force origin main        # 强制覆盖远端，会触发重新发布
```

`--force` 会改写历史，团队协作时不建议；单人维护可以。

**方式 3：不改代码，先掩盖问题**
仓库 → Settings → Pages → 暂时 Unpublish；或把 `main` 保护起来先不合入。

---

## 4. 内容更新后多久生效

| 环节 | 实测/规则 | 说明 |
|---|---|---|
| push → Actions 跑完 | **约 23 秒** | run 45978128108 实测 |
| push → 线上 URL 真能取到新内容 | **22 秒** | 见第 8 节原始记录（含 `?cb=` 绕缓存） |
| GitHub Pages 响应头 `Cache-Control` | `max-age=600` | **GitHub 强制，无法改** |
| 浏览器/微信里旧内容最长停留 | **约 10 分钟** | 受上面这行影响 |

### 重要提醒：`site/_headers` 在 GitHub Pages 上不生效

`site/_headers` 里写的 `Cache-Control: no-cache` 是**给 Cloudflare Pages / Netlify 用的**，
GitHub Pages **完全忽略这个文件**。实测线上 `/content.js` 的响应头是：

```text
{"s":200,"cc":"max-age=600","etag":"\"6b095465-6e6f\"","server":"GitHub.com","age":"151"}
```

所以：

- 甲方推完内容**自己刷新看不到变化**是正常的，最多等 10 分钟；
- 手机端微信内置浏览器缓存更顽固，建议分享链接带 `?v=20261127` 这类参数强制刷新；
- 若以后切到 Cloudflare Pages，`_headers` 会开始生效，改完 1–2 分钟即刷新。

---

## 5. 资源加载实测结论（真实请求，非推测）

### 5.1 方法

从本机对公网地址发真实 HTTPS 请求，脚本 `docs/_deploy-probe.js`（Node 原生 `https` 模块）：
逐个请求 URL，打印**状态码 + 响应字节数 + Content-Type**，并抽查返回的 HTML 内容。

> 说明：本机 `Invoke-WebRequest` 与 `curl.exe` 在此沙箱里都因 TLS 传输层被拦而失败
> （`schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS` /
> `基础连接已经关闭`）。这是**本机环境问题，不是站点问题**——同一台机器上 Node 的
> HTTPS 请求全部成功。所以证据一律用 Node 采集，原始输出如下。

```powershell
node docs\_deploy-probe.js
```

### 5.2 实测结果（2026-11-27T10:07:40Z，即 18:07 UTC+8）

| 状态码 | 字节 | Content-Type | 请求路径 |
|---|---|---|---|
| **200** | 5344 | text/html; charset=utf-8 | `/`（目录形式，等价首页） |
| **200** | 5344 | text/html; charset=utf-8 | `/index.html` |
| **200** | 4895 | text/html; charset=utf-8 | `/needs.html` |
| **200** | 6537 | text/html; charset=utf-8 | `/detail.html?id=req-001` |
| **200** | 6537 | text/html; charset=utf-8 | `/detail.html?id=req-002` |
| **200** | 4998 | text/html; charset=utf-8 | `/about.html` |
| **200** | 4847 | text/html; charset=utf-8 | `/contact.html` |
| **200** | 35429 | text/css; charset=utf-8 | `/assets/app.css` |
| **200** | 22195 | application/javascript; charset=utf-8 | `/assets/app.js` |
| **200** | 9120 | text/css; charset=utf-8 | `/assets/tokens.css` |
| **200** | 342 | image/svg+xml | `/assets/favicon.svg` |
| **200** | 51750 | image/png | `/assets/og-image.png` |
| **200** | 1129 | image/svg+xml | `/assets/qr-placeholder.svg` |
| **200** | 28271 | application/javascript; charset=utf-8 | `/content.js` |
| **200** | 203 | text/plain; charset=utf-8 | `/robots.txt` |
| **200** | 1177 | application/xml | `/sitemap.xml` |
| **404** | 9379 | text/html; charset=utf-8 | `/__not_exist__.html`（故意请求不存在的页，确认 404 正常） |

**结论：5 个页面的 3 个入口形态 + 全部 8 个 assets + content.js + robots + sitemap 共 16 项全部 200，0 个 404/5xx。**

### 5.3 子路径是否导致资源 404？—— 没有

页面全部使用 `./assets/...`、`./needs.html` 相对引用，在 `/qingtengli-community/` 子路径下解析正确。
逐页把 HTML 里**每一个** `href`/`src` 抽出来解析成绝对 URL 再真实请求，脚本 `docs/_deploy-link-check.js`：

```text
独立 URL 请求数: 11    问题数: 0
  200  .../index.html
  200  .../assets/favicon.svg
  200  .../assets/tokens.css
  200  .../assets/app.css
  200  .../needs.html
  200  .../about.html#how-to-post  →  about.html
  200  .../about.html
  200  .../contact.html
  200  .../content.js
  200  .../assets/app.js
  200  .../detail.html
```

页面间跳转（首页 → 需求列表 → 详情 → 返回 → 机构/联系/底部导航）全部命中 200，
`tel:057188800000` 这类非 HTTP 链接按预期跳过（不发请求）。

> 附带验证：`https://6a657.github.io/qingtengli-community`（不带尾斜杠）返回 **301** 跳转到带斜杠版本，
> 这是 GitHub Pages 正常行为，不是错误。

### 5.4 脚本是否真能跑起来（不只是文件能下载）

> **说明与降级**：本机 Chrome / Edge 无头模式在沙箱里起不来
> （Chrome: `FATAL:mojo platform_channel.cc:112 Check failed: 拒绝访问 (0x5)`；
> Edge 同样的管道权限问题），所以**没能用真浏览器截图**。
> 改用 jsdom 从公网抓 HTML、真实执行 `content.js` + `app.js`，检查 DOM 渲染结果。
> 这能证明「脚本在子路径下能加载并正确渲染」，但**不能替代真机视觉验收**——
> 视觉部分以内测阶段 qa-review 的走查结论为准。

脚本 `docs/_deploy-dom-check.js` 实测结果（五页全 PASS）：

| 页面 | window.CONTENT 注入 | 降级模式 | 应用样式表 | 空数据槽 | 底部导航 | 脚本报错 | 正文长度 |
|---|---|---|---|---|---|---|---|
| index.html | ✅ true | false | 2 | 0 | 4 | 无 | 1928 |
| needs.html | ✅ true | false | 2 | 0 | 4 | 无 | 1249 |
| detail.html?id=req-001 | ✅ true | false | 2 | 0 | 4 | 无 | 1403 |
| about.html | ✅ true | false | 2 | 0 | 4 | 无 | 1505 |
| contact.html | ✅ true | false | 2 | 0 | 4 | 无 | 1113 |

渲染出的实际文本（证明不是白屏）例如首页：

```text
青 青藤里社区互助服务站 示范站点 青藤里社区 · 邻里互助 有事说一声，邻居搭把手
停水通知、帮老人带菜、打理小花园，都在这一页。看到能帮的，打个电话就行。
看看谁需要帮忙 我想发布一条 可搭把手的几类事 帮买菜 / 代取药 2 小花园打理 ...
```

需求详情页：`帮买菜 · 4 号楼 2 单元 … 已登记 1 人 · 需 2 人`（`?id=` 参数正常生效）。

**异常兜底也实测了**：访问 `detail.html?id=does-not-exist` 返回 200 且页面显示
「没找到这条需求 / 可能是链接少了编号，或者这条需求已经撤下」+ 「看全部需求」「回首页看通知」按钮，
**没有白屏、没有死链**。

### 5.5 自测脚本没有进入公开仓库

`site/_dev/` 已在 `.gitignore` 里排除，38 个跟踪文件里不含任何 `_dev` 条目：

```powershell
git ls-files | Select-String '_dev'    # 无输出
```

线上也确认取不到：

```text
404  https://6a657.github.io/qingtengli-community/_dev/selfcheck.js
404  https://6a657.github.io/qingtengli-community/_dev/preview.js
```

> 保留项：`site/README-dev.md` 是维护说明，**故意发布**（甲方和新接手的人用得上，不含敏感信息）。
> `site/_headers` 也会被发布成静态文件（245 字节），无安全影响，且切 Cloudflare 时要用。

---

## 6. 手机 4G 实测结论

### ⚠️ 待甲方用手机实测（本项未完成）

**开发环境没有手机，也没有 4G 网络，这一项我做不了，不编造结果。**

需要甲方做的（约 3 分钟）：

1. 关掉 WiFi，确认手机走 4G/5G 流量（**不要用 WiFi**，否则测不到运营商网络下的可达性）；
2. 手机浏览器打开：`https://6a657.github.io/qingtengli-community/`
3. 依次点：首页 → 「看看谁需要帮忙」→ 任一条需求卡片 → 返回 → 底部「机构」「联系」；
4. 在「联系我们」页点一下**值班电话**，确认能唤起拨号盘（号码是示意号 0571-8888 0000，**不要真拨**）；
5. 微信里把链接发给文件传输助手，看分享卡片**有没有缩略图**（这是 og:image 是否生效的唯一可靠验证）。

请把结果填进来：

| 检查项 | 结果 | 备注 |
|---|---|---|
| 4G 下首页能否打开 | ☐ 能 / ☐ 不能 | 打不开请记下运营商+城市+报错截图 |
| 首屏出现时间 | ___ 秒 | 主观即可 |
| 五个页面跳转正常 | ☐ 是 / ☐ 否 | |
| 图片/样式是否正常（无白板无裸样式） | ☐ 正常 / ☐ 异常 | |
| 点电话能唤起拨号盘 | ☐ 能 / ☐ 不能 | |
| 微信分享卡片有缩略图 | ☐ 有 / ☐ 无 | |
| 截图存放路径 | `docs/screenshots/4g-*.png` | |

### 如果 4G 打不开怎么办（预案，非现状）

目前**没有任何证据表明 `github.io` 在境内 4G 下不可访问**，但这是已知风险点
（GitHub Pages 的 CDN 在境内部分运营商网络下偶有波动）。若甲方实测打不开：

1. **立即升级 Cloudflare 双活为必做项**（第 7 节步骤，10 分钟内可完成），
   用 Cloudflare Pages 的 `*.pages.dev` 域名作为主入口；
2. 若 `pages.dev` 同样不稳，Plan C：把 `site/` 五个文件 + `assets/` 直接打包成 zip
   交给甲方，挂到其自有虚拟主机 / 对象存储（纯静态，无需任何后端，上传即用）；
3. 无论哪种，站点本身不用改动——这也是坚持用纯静态、零构建的原因。

---

## 7. 甲方手动配置 Cloudflare Pages 双活（加分项，不阻塞交付）

### 状态：⏳ 待甲方手动完成

**为什么必须甲方手动做**：Cloudflare 的授权是浏览器里的 OAuth 会话，
命令行拿不到凭据（也**不该**为了拿凭据去索取账号密码），且本机未安装 `wrangler`。
所以这一步只能由已登录 Cloudflare 的甲方在网页上点。

### 7.1 操作步骤（跟着点，约 5 分钟）

1. 打开 https://dash.cloudflare.com/ → 左侧 **Workers & Pages**；
2. 点 **Create**（创建）→ 选 **Pages** 标签页 → **Connect to Git**（连接到 Git）；
3. 首次会要求授权 GitHub：点 **Connect GitHub**，在弹窗里登录 **6a657** 账号，
   授权范围选 **Only select repositories** → 勾选 **qingtengli-community** → Install & Authorize；
4. 回到 Cloudflare，在仓库列表里选 **qingtengli-community** → **Begin setup**；
5. 构建设置照下面填（**关键是 Build output directory**）：

   | 字段 | 填什么 |
   |---|---|
   | Project name | `qingtengli-community`（决定域名 `qingtengli-community.pages.dev`） |
   | Production branch | `main` |
   | Framework preset | **None** |
   | Build command | **留空**（不要填 `npm run build`，本站无构建） |
   | Build output directory | **`site`** |

   > ⚠️ 注意：这里填 `site` 是因为**仓库里的站点在 `site/` 子目录**。
   > 任务书里「若已把 site 内容放仓库根，这里填 `/` 或留空」那种情况我们没有采用
   > ——我方采用的是 workflow 发布方案，仓库结构保持原样，所以**必须填 `site`**。
   > 填错会得到 404 首页，回来把这一格改成 `site` 再 Redeploy 即可。

6. 点 **Save and Deploy**，等 1–2 分钟构建完成；
7. 拿到第二个公网地址：`https://qingtengli-community.pages.dev/`；
8. **回归验证**（务必做）：在浏览器打开这个 `pages.dev` 地址，
   确认五个页面能互相跳转、样式正常、电话能点。Cloudflare 的目录规则和 GitHub 略有差异，
   必须实测不能假设。

### 7.2 双活配好后的好处

- 多一条独立链路，`github.io` 抽风时甲方可临时改用 `pages.dev` 分发；
- Cloudflare Pages **认 `_headers` 文件**，届时 `site/_headers` 里的
  `Cache-Control: no-cache` 开始生效，内容改完 **1–2 分钟**就能刷新，不再是 10 分钟；
- 以后要绑自有域名（如 `qingtengli.org`）也可以直接在 Cloudflare 做。

### 7.3 不做会怎样

**不阻塞交付。** GitHub Pages 那条链路已经完整可用、HTTPS 正常、实测全 200。

---

## 8. 内容更新生效时间（实测原始记录）

为了拿到**真实数字而不是拍脑袋**，我推了一个带时间戳的 `robots.txt` 注释，然后轮询线上：

```text
push start = 18:06:15
waiting for marker 'deploy-probe-20261127-180615'
t=9s   MISS
t=14s  MISS
HIT after 22s        ← 线上已取到新内容
```

随后用 `git revert` 撤回该测试提交并推送，线上确认标记消失：

```text
5f43fac..05ed800  main -> main
{"status":200,"hasMarker":false,
 "lastLine":"Sitemap: https://6a657.github.io/qingtengli-community/sitemap.xml"}
```

**同时验证了回滚链路（第 3.3 节的方式 1）确实可用。**
测试提交保留在历史里（`5f43fac` + `05ed800`），是有意的审计痕迹，不影响站点内容。

---

## 9. 上线件补齐情况

| 项 | 状态 | 实际值 |
|---|---|---|
| `robots.txt` 真实域名 | ✅ 已替换 | `Sitemap: https://6a657.github.io/qingtengli-community/sitemap.xml` |
| `sitemap.xml` 真实域名 | ✅ 已替换，5 条 | index / needs / detail / about / contact 五个 `<loc>` 全部指向 `6a657.github.io/qingtengli-community` |
| `og:image` 绝对 URL | ✅ 已改 | 五页统一 `https://6a657.github.io/qingtengli-community/assets/og-image.png` |
| `og:image:width/height` | ✅ 已补 | `1200` / `630`（文件实测确认是 1200×630 真 PNG，51750 字节） |
| `og:url` | ✅ 已补 | 五页各自的绝对地址 |
| `rel=canonical` | ✅ 已补 | 五页各自的绝对地址 |
| `og:title` / `og:description` | ✅ 原有，逐页独立 | 首页/需求/详情/机构/联系五套文案均不同 |
| `<title>` / `meta description` | ✅ 原有，逐页独立 | 五页各不同 |
| `favicon` | ✅ 原有 | `./assets/favicon.svg` |
| `theme-color` | ✅ 原有 | `#1E6B4F` |
| `<html lang="zh-CN">` | ✅ 原有，五页都有 | 已实测确认 |

`example.org` 占位符全站清零（实测扫描 `*.html/*.js/*.xml/*.txt/_headers`，无残留）。

---

## 10. 已知降级项（按约定保持，未改动）

| 项 | 现状 | 说明 |
|---|---|---|
| `form.provider` | `"none"` | 站点不收集任何个人信息，报名认领走值班电话，合规上更稳 |
| 详情页表单跳转 | 无 | 详情页只有「打电话」入口，没有跳转表单的按钮 |

这两项是**有意为之的降级**，不是没做完。`content.js` 里 `provider: "none"` 的注释也写清了以后要接在线表单时怎么改。

---

## 11. 有哪些没做完 / 需要谁接手

| # | 事项 | 状态 | 谁来做 | 影响 |
|---|---|---|---|---|
| 1 | **手机 4G 实测**（第 6 节） | ❌ 未做 | **甲方**，3 分钟 | 不阻塞上线，但影响「境内可达性」结论的确定性；若打不开则触发第 6 节预案 |
| 2 | **Cloudflare Pages 双活**（第 7 节） | ⏳ 待手动 | **甲方**，5 分钟 | 加分项，不阻塞 |
| 3 | 真浏览器视觉截图 | ❌ 未做 | 已由内测阶段 qa-review 覆盖 | 本机 Chrome/Edge 被沙箱拦住，未能补拍线上截图；DOM 渲染已用 jsdom 验证 |
| 4 | 自有域名绑定 | ⏳ 未做 | 甲方决策 | 现在用的是 `github.io` 二级域名，够用；要品牌域名需甲方买域名后在 Pages 里加 CNAME |
| 5 | 站点备案 | ⏳ 不涉及 | 甲方 | 静态站点挂在境外，无需 ICP 备案；若绑境内服务器则需备案 |

**没有留任何「点不动的按钮」**：页面内所有可点元素实测都有去处（200 或 `tel:`）。

---

## 12. 复验命令速查（下一个人接手时照着跑）

```powershell
cd "C:\Users\YSF\Desktop\ai web"

# 1) 状态码全量探测（16 项 + 内容抽查）
node docs\_deploy-probe.js

# 2) 逐页链接/资源 200 检查
node docs\_deploy-link-check.js

# 3) 线上 DOM 渲染检查（需 jsdom，见下）
node docs\_deploy-dom-check.js

# 4) 仓库与部署状态
gh repo view 6a657/qingtengli-community --json url,visibility
gh api repos/6a657/qingtengli-community/pages
gh run list --repo 6a657/qingtengli-community --limit 3
```

> `_deploy-dom-check.js` 需要 jsdom。本机装法（装在临时目录，不污染项目）：
> ```powershell
> cd $env:TEMP; mkdir jsdomenv; cd jsdomenv
> npm install jsdom --prefix $env:TEMP\jsdomenv
> ```
> 项目本身**没有 node_modules、没有依赖**，站点上线不依赖这些脚本。
> `docs/_deploy-*.js` 是交付方的验证工具，不参与部署（Pages 只发 `site/`）。

---

## 13. 变更清单（本次上线动了哪些文件）

| 文件 | 改动 |
|---|---|
| `.gitignore` | 新建。排除 `site/_dev/`、`node_modules/`、`*.xlsx`、`*.csv`、调试残留、`dsh-agile-team/` |
| `.github/workflows/deploy-pages.yml` | 新建。Pages 发布工作流 |
| `site/robots.txt` | `www.example.org` → 真实域名 |
| `site/sitemap.xml` | 5 处 `www.example.org` → 真实域名 |
| `site/{index,needs,detail,about,contact}.html` | 各页 `og:image` 改绝对 URL，补 `og:image:width/height`、`og:url`、`rel=canonical` |
| `docs/04-deploy-log.md` | 新建。本文档 |
| `docs/_deploy-probe.js` 等 3 个 | 新建。上线验证脚本（状态码探测 / 链接检查 / DOM 渲染） |

**未改动**：页面结构、样式、内容文案、`docs/01-03`、`design/` 全部原样。
`site/content.js` 一行未动（`form.provider` 保持 `"none"`）。
