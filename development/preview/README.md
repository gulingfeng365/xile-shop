# 喜乐.shop 私有 Preview 部署
只推受信任的改动到 preview，测试通过后 Actions 固定运行 Pages 的 preview 分支，不配置 main 自动发布或自动合并。Draft PR 保持打开，由提交者更新版本、更新摘要和已知问题。

## 首次启用
- 在此 Pages 项目开启覆盖 *.xile-shop.pages.dev 的 Cloudflare Access；不覆盖裸域 xile-shop.pages.dev 或喜乐.shop。仅放行明确的测试账号，以及用于只读健康验证的专用 Access 服务令牌。
- GitHub environment xile-preview 只允许 preview 分支。变量 XILE_CLOUDFLARE_ACCOUNT_ID 与 XILE_PREVIEW_ACCESS_APP_ID；环境密钥 XILE_PAGES_PREVIEW_API_TOKEN（账户范围 Pages 写入、Access 应用策略和组织读取，不给任何 D1 读取或写入权限）及 XILE_PREVIEW_ACCESS_CLIENT_ID、XILE_PREVIEW_ACCESS_CLIENT_SECRET。不要提交密钥。
- Pages preview（不是 production）绑定三个独立数据库，并配置 XILE_PREVIEW_MODE、XILE_OWNER_UID、XILE_PREVIEW_ACCESS_TEAM（仅账号对应的 cloudflareaccess.com 主机）及 XILE_PREVIEW_ACCESS_AUD。各库的 xile_preview_identity 记录必须与绑定名称一致。只用 SQL 结构与合成账户，严禁从正式 D1 导入数据。含迁移的开发先在这三库的适用库中完成兼容迁移，再更新发布分支。
- 未完成 Access、隔离绑定或 CI 密钥配置时没有可用测试版，不另建公开的绕行入口。

## 发布验证
每次真实功能更改在 preview 单独提交，Draft PR 写清变化、已知问题和版本。Actions 重新验证 Access 政策、三个固定的测试库绑定及正式部署与配置的指纹；部署至 https://preview.xile-shop.pages.dev 和独立内容地址，两个地址都要未经授权跳转至指定的 Access 登录、经服务令牌读取本次提交、三个测试库标识和项目首页，才记录发布成功。裸域及 main 不参与发布。
