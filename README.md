# Siri-LLM · 圈 X 账号登录测试版

此分支基于正式版 1.7.0，供 iPhone 真机验证。仅改圈 X，正式版 main 与小火箭订阅不变。尚未完成真实 OpenAI 授权、Safari 回调或手机网络验证。

## 安装

停用正式版同名重写，不要两份同时开。把下面两条分别放在现有对应段落下。缺少段落时才新增标题。保存后刷新远程资源，确认已启用重写与 MITM。无需在本机存放 JS 文件。请勿将 auth.openai.com、api.openai.com 加入解密范围，不要在抓包或记录请求体时登录。

```ini
[rewrite_remote]
https://raw.githubusercontent.com/gudandewo/siri-llm/feature/chatgpt-login-qx/Siri.LLM.quanx.conf, tag=SiriLoginBeta, enabled=true

[http_backend]
https://raw.githubusercontent.com/gudandewo/siri-llm/0dcc77b8f5f55048c81348816366488d9f8f5c6a/dist/QXLogin.js, tag=SiriLogin, path=^/siri-llm/
```

## 启用本机 HTTP 服务

在圈 X 设置中进入 HTTP Backend（HTTP 后端），开启该功能的独立开关。检查监听地址为 `127.0.0.1`，端口为 `9999`。仅供本机使用，不要开放到局域网。确认列表中已有 SiriLogin，不必重复添加。首次启用后断开并重新连接圈 X。

若 Safari 提示无法连接服务器，先核对以上开关、端口和当前生效的配置。可在同一 `[http_backend]` 段临时添加下面的诊断行，保存并更新资源后访问 `http://127.0.0.1:9999/qxtest/`。看到 QX OK 表示该路径已响应，测试结束可删除诊断行。

```ini
https://raw.githubusercontent.com/gudandewo/siri-llm/4f8840462d40dacc68eb9474a04cd09bc7e91ba4/dist/QXCheck.js, tag=QXCheck, path=^/qxtest/, enabled=true
```

## 登录和切换

1. 在 Safari 地址栏输入 `http://127.0.0.1:9999/siri-llm/`，保留末尾斜线。也可在「反馈与申诉」打开原面板，在「维护」中点「ChatGPT 套餐登录与切换」。如果打不开或提示本机请求失败，先停止登录，检查本机服务与重写是否已加载。
2. 在本机页面点 Continue with ChatGPT。仅在官方授权页面登录，核对应用名称 Siri-LLM 和所需权限。首次授权会注册一个客户端。授权成功后浏览器应回到本机页面。不要分享回调链接或验证码。
3. 点「获取可用模型」，选择账号实际可用的模型，再点「启用 ChatGPT 套餐」。授权本身不会切换模式。用无隐私内容测试 Siri，检查 ChatGPT 用量。原面板的服务商、余额、测试按钮仍属 API Key 配置，不能用于判断套餐是否生效。
4. 本机页可以切回 Key 模式，或退出并清除本机凭证。使用其他账号前请退出并选择注册其他账号。仅保留最近一个注册标识。卸载前请退出并在 ChatGPT 设置中检查授权，然后删除本机服务行，恢复 [main 版](https://github.com/gudandewo/siri-llm/tree/main) 重写并刷新。

## 限制与风险

- 仅适用于获准使用套餐的账号。用量受账号、工作区和可用点数限制。文字、续聊、撰写和图像输入取决于所选模型。沿用原面板的联网搜索开关。套餐接口不支持生成图片。圈 X 需缓冲完整 SSE 后才能回送 Siri，长回答可能超时。
- 账号模式仅向官方 Responses 接口提交问题。脚本捕获的失败不会自动改用 API Key 或重发给千问。原版模式的回退行为不变。若重写根本没执行，脚本不能控制系统原始请求。
- 本机服务仅接受指定 Host，操作要求同源 Origin 和专用请求头。使用 PKCE、state、nonce 和 RS256 验签。令牌不写入网页存储或 Git。圈 X 的 $prefs 是共享脚本存储，不具备独立钥匙串隔离。其他脚本、备份和抓包可能泄露凭证。只在所有脚本可信的设备上测试，建议默认不勾选续期。短会话到期需重登，续期模式在接近过期时按需轮换。并发保护依赖圈 X 的共享存储，非原子锁。退出后请到 ChatGPT 设置断开不再使用的授权。退出不会清空原版的对话缓存或 API Key。
- 登录页仅供本机 Safari 使用。若授权失败，请仅报告页面错误文字，勿发送包含地址栏、令牌或账号的截图。不要改用 Cookie 或复制网页登录凭证。
- 无自动同步或自动部署。测试分支内的脚本均锁定到提交。更新时核对两条配置，尤其是本机服务地址。

## 开发验证

在含完整历史的仓库运行 `python3 login/build.py`，再运行 `node login/test.cjs` 和 `node login/ui-test.cjs`（Node 24）。测试使用临时 RSA 密钥和模拟网络，不会扣费。构建从本仓库固定历史读取原版脚本。

参考 [OpenAI 开源授权规范](https://developers.openai.com/siwc/token-sharing-open-source)、[接口限制](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) 和 [Quantumult X 本机服务示例](https://github.com/crossutility/Quantumult-X/blob/master/sample-backend.js)。

原项目 [SirilLM/siri-llm](https://github.com/SirilLM/siri-llm/tree/23b18610cf9debde62db45addc9675fd23b4b366)，Copyright (c) 2026 baby (Yu9191)。gudandewo 增加圈 X 账号登录、请求处理与面板入口。保留 [MIT 许可](LICENSE)、[第三方声明](NOTICE) 和 [Apache 2.0 许可](licenses/NSNanoCat-util.txt)。
