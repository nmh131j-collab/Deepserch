# Deepserch · 研究重组工作台

**[下载 Windows x64 版](https://github.com/nmh131j-collab/Deepserch/releases/download/v1.1.0/Deepserch-1.1.exe)** · [发布说明与 SHA-256 校验文件](https://github.com/nmh131j-collab/Deepserch/releases/tag/v1.1.0) · [只使用提示词](https://github.com/nmh131j-collab/research-reframing-prompt)

Deepserch 是一款中文研究工作台。导入材料，按行核对 AI 的引用，保留不同解释和每次修订，再把完整工作记录导出为 Markdown。

例如，用发言次数衡量社区参与时，怎样处理一位没在会上发言、却用路线图改变了最终方案的居民？内置的虚构案例可以带你走完这一轮分析。

桌面版由原 Academia Co-scientist 应用独立化改写，保留十项工作约定和五种关注方向，不需要原平台账号或 SDK。无需密钥即可使用手动对话；自动分析需要另外配置模型。

> Windows 用户请下载上方的 EXE 文件。GitHub 的 **Code → Download ZIP** 是源码，不含已编译的程序。

## 第一次打开

请先保存并退出旧版，再双击 **Deepserch-1.1.exe**。新版沿用旧版研究记录和当前服务设置，不会自动替你切换模型。不需要安装 Node.js、Python 或启动服务器。运行环境为 Windows 10/11 x64、.NET Framework 4.8 和 Microsoft Edge WebView2 Runtime。如电脑缺少运行时，请从 [Microsoft WebView2 官网](https://developer.microsoft.com/microsoft-edge/webview2/) 安装 Evergreen Runtime。本构建未做商业代码签名。

**最快的试用方式：** 点“试用示例” → “生成分析提示词” → “复制完整提示词”，在你选用的 AI 对话窗口粘贴并发送。回到 Deepserch，粘贴回答，点“保存到工作台”。不用创建 API 密钥，也可手写分析结果。手动模式只整理材料和提示词，不会自行生成 AI 回答。

在右下方写下意见，例如“请区分会上发言频率和对最终方案的影响，明确哪些判断暂时无法证实”。点击“生成修订提示词”，用相同方法保存下一轮。右上选择轮次，核对每轮的材料、回答原文及编辑版本。导出记录可得到 Markdown 文件。

## 处理自己的材料

- 可粘贴文本、导入文本型 PDF、DOCX、TXT 或 Markdown。每个文件不超过 32 MB。Word 读取正文，PDF 按页提取文字，不处理嵌入图片或扫描件，不保证还原多栏、表格和脚注顺序。旧版 DOC 先另存为 DOCX。分析前核对文本。
- 导入一份文件或加载示例会新建研究。直接改写输入区后，从左侧按钮重新分析，右侧修订使用所选历史轮次的材料。修改工作约定只对当前研究的后续分析生效。
- 研究材料最多 38,000 字符，工作约定 14,000，修订意见 8,000，待修订的结果 16,000。输入和编号合计上限 95,000 字符。实际上下文还受模型限制。
- “导出记录”包含当前输入、工作约定、各轮材料、回答、编辑和意见。手动回答要先点保存；仅复制提示词或在弹窗内输入不算保存回答。没有自动文献检索。

## 自动分析（可选）

**先看谁给你发了密钥，而不是看它长什么样。** 服务地址决定请求发给谁，API Key 决定你用谁的账号，模型 ID 决定由哪个模型回答。OpenAI 兼容表示请求格式相同，不代表各家的密钥能互用。

1. 点击左下角“模型设置”。没有密钥就选手动对话。如果要用 Gemini，选择“Google Gemini · AI Studio”，点链接打开 [Google AI Studio](https://aistudio.google.com/apikey)，自行创建并复制密钥。
2. 在软件内粘贴对应平台的 API Key，不需要写 Bearer。点击“获取模型列表”。这一步会向选定地址请求模型目录，不会发送论文和研究材料。
3. 在下拉框选一个支持文本对话的模型。列表超过十个时可以搜索。点击“保存设置”。以后可随时重新获取，模型新增不需要更新软件。
4. 初始选项只是备选，不等于当前账号已开通。平台若不允许获取列表，可选择“手动填写 ID”。模型在目录中也不保证有额度或支持本应用的接口。首次使用建议用虚构示例试跑。

如果你收到的是“兼容 OpenAI 的地址 + Key”，请选择 **OpenAI 兼容接口 · 自定义地址**，而不是 OpenAI 官方。使用发放密钥的服务商给的 HTTPS Base URL，保留 /v1 等前缀。例如基础地址为 https://api.example.com/v1 时，软件会查询 /v1/models，分析发到 /v1/chat/completions。更改地址后需重新填写密钥。只支持 Chat Completions，不适用于仅提供 Responses 的第三方服务。

| 模式 | 如何准备 |
| --- | --- |
| 手动对话（默认） | 不需要 API。自己选择把哪些材料复制给外部 AI，或自行填写分析。 |
| [DeepSeek](https://api-docs.deepseek.com/) | 填写开发者 API Key 和可用模型名，使用 Chat Completions 接口。 |
| [Google Gemini](https://ai.google.dev/gemini-api/docs/openai) | 用 Google AI Studio 密钥。内置 Google 官方的 OpenAI 兼容接口，不需要另填地址。 |
| [OpenAI](https://developers.openai.com/api/docs/guides/text) | 选择支持 Responses 的文本模型，使用 OpenAI 开发者平台密钥。 |
| [Claude](https://platform.claude.com/docs/en/api/messages/create) | 填写 Anthropic API Key 和可用模型 ID，使用 Messages 接口。 |
| [Ollama](https://docs.ollama.com/api/chat) | 单独安装并启动 Ollama，在本机准备好模型，填写实际模型名称。程序访问 127.0.0.1:11434；希望离线处理时请选择本地模型而非云端模型。 |

软件不附带模型、API 密钥或额度。云端请求会把工作约定、材料、来源文件名、关注方向及修订所需的回答和意见发送给所选服务，可能消耗额度。切换服务时移除旧密钥。本地保存的密钥使用 Windows DPAPI 按当前系统用户加密保存，不写进导出记录。连接失败请检查网络、额度、模型名或本机模型服务。

## 数据和备份

在资源管理器地址栏打开 `%LOCALAPPDATA%\Deepserch`。研究记录保存在 `notes`（可读 JSON），归档移至 `archived`，配置在 `provider.json`。关闭软件后可复制 notes 和 archived 备份，或从 archived 将记录移回 notes。历史和导出的文档是明文，注意共享电脑上的文件访问权限。软件不自动上传记录到 GitHub。

## 从源代码构建

仅修改源码时需要下列步骤。使用 Windows x64、Node.js 24 和系统 .NET Framework 4.8 编译器。在源码文件夹终端执行：

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run build
npm.cmd test
```

首次构建从 NuGet 取 Microsoft.Web.WebView2 1.0.3405.78，运行系统 tar.exe 解包。构建脚本使用同级目录 ../wv、../release、../check，建议在独立目录内构建。成品是 ../release/Deepserch.exe。测试使用隔离数据、合成文档和模拟接口，不访问真实模型。测试入口和模拟接口不编入正式版。第三方组件声明随程序解包至 runtime 文件夹。

- src/research.js：原应用的原则、案例及关注方向。
- src/App.jsx、src/style.css：工作台和本地记录操作。
- src/local.js：材料解析、请求构造、编号和 Markdown 导出。
- Host.cs、Models.cs、src/Config.jsx：Windows 宿主、文件存储、密钥管理、模型目录和分析接口。
- build.cjs：编译 React 前端、打包依赖，并调用 C# 编译器生成单文件程序。
