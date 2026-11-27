# 甲方手动操作指引（Cloudflare 双活）

> 这一步是**加分项，不阻塞交付**。GitHub Pages 那条链接已经能上线。
> 但它对冲一个真实风险：**部分国内网络环境打不开 `github.io` 域名**。双活就是两个链接并行，一个不透另一个。
> 全程 5 步，不花钱，不买域名。

---

## 前提

你已经登录 https://dash.cloudflare.com/ 。如果没登，先登。

---

## 5 步操作

### 第 1 步：进入 Pages

左侧栏找 **Workers & Pages**（或在顶部搜索框输入 Pages）→ 点进去。

### 第 2 步：创建项目

点右上角 **Create** → 选 **Pages** 标签 → 点 **Connect to Git**。

### 第 3 步：授权 GitHub 并选仓库

- 第一次会让你授权 Cloudflare 访问 GitHub，点 **Install & Authorize**，按提示同意即可
- 授权回来后，在仓库列表里选我们那个仓库（名字形如 `qingtengli-community`）
- 点 **Begin setup**

### 第 4 步：填构建设置（**这步最容易填错**）

| 字段 | 填什么 |
|---|---|
| Project name | 随意，建议 `qingtengli` |
| Production branch | `main` |
| Framework preset | **None** |
| Build command | **留空，什么都不要填** |
| Build output directory | `site` |

> 我们是纯静态站，没有构建步骤。**Build command 必须留空**，填任何东西都会导致部署失败。

### 第 5 步：部署

点 **Save and Deploy**，等 1–2 分钟。成功后你会看到一个 `https://xxxx.pages.dev` 的链接。

**把这个链接发给我。**

---

## 如果卡住了

| 现象 | 原因与做法 |
|---|---|
| 仓库列表里找不到我们的仓库 | 第 3 步授权时没勾选这个仓库。回 GitHub → Settings → Applications → Cloudflare Pages → Configure → 勾上该仓库 |
| 部署失败，提示找不到 `index.html` | 第 4 步 Build output directory 填错了，必须是 `site`（不是 `/site`，不是 `./site`） |
| 页面打开是 404 | 同上，检查 build output directory |

---

## 你不用做的事

- ❌ 不用买域名
- ❌ 不用配 DNS
- ❌ 不用填任何环境变量
- ❌ 不用改任何代码

**做完只需回我一句「Cloudflare 好了」，或者把 `*.pages.dev` 链接贴给我。**
