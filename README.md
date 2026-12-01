# Lumen Studio

A server-hosted web client for OpenAI-compatible chat APIs, with persistent conversations, model discovery, reasoning display, and LM Studio model management.

The interface follows your browser's preferred language: Chinese for Chinese language settings, and English otherwise.

System prompt presets store only prompt text. The built-in `empty` preset clears the prompt. During an open browser session, the current prompt/preset follows navigation and new conversations; save it as a new preset, update or rename a selected preset, or delete it. Existing parameter presets remain readable, but selecting them applies only their system prompt. Applied prompts are saved with conversations, separately from shared model sampling settings, so applying a prompt never changes temperature, Top P or output limits.

At narrow desktop and mobile widths, model settings open in an overlay drawer without moving or shrinking the conversation.

Generation runs as a server task with a durable request ID. Closing the page, switching apps or losing the browser connection does not cancel it; reopening reconnects to the same task without resending the model request. Only the initial question/pending message and terminal reply are saved; partial output stays in server memory. Task metadata is kept in a private `generation-tasks/` directory beside the workspace file, without API keys, request bodies or partial prose. A server restart marks unfinished tasks interrupted rather than automatically retrying a potentially billed request. The API must be reachable from the website server.

The server stops a reply when received answer text, exposed reasoning and tool arguments reach approximately 30,000 tokens using the same text estimator as the interface, retaining the received content like a manual stop. This is an estimate, not a billing-token guarantee; hidden reasoning not exposed by an API cannot be counted as it happens. The server receives a model stream even when non-streaming display is selected, so the browser display preference does not disable this guard. No input-token limit is imposed.

Replies render Markdown tables, lists, code and LaTeX formulas, including Chinese text in `\text{...}`. Math supports `$...$`, `$$...$$`, `\(...\)` and `\[...\]` through KaTeX. Rendering also applies to saved history and updates during streaming as delimiters close. Copy, export and server storage preserve the original message. Browser libraries and mathematical fonts are bundled locally; no CDN is required. See [rendering dependency versions and licenses](src/vendor/README.md).

## Quick start

Requires Node.js 20.3 or later. No application dependencies need to be installed.

1. Download and extract this repository, or clone it.
2. On Windows, double-click **`start.bat`**. A CMD window opens and launches the website in your browser.
3. Open **API connection** and click **New**. Choose **Vertex AI Express** to enter only your Express API key, **OpenAI / compatible API** for a custom base URL and key, or **Google Gemini (AI Studio)** for an AI Studio key. Click **Connect**.
4. Select a discovered model and start chatting.

Keep the CMD window open while using the website. Closing it stops the server. The default address is `http://127.0.0.1:4177`.

On other platforms, run:

```sh
node scripts/dev.mjs
```

Then open the address shown in the terminal. A fresh installation creates its own workspace in `data/`; no existing server, account, domain, or external database is required. For a different port or data directory, set `PORT` or `LUMEN_DATA_DIR` in the process environment. See the [deployment guide](deploy/README.md) for all configuration variables and reverse-proxy setup.

## API compatibility

**Vertex AI Express** uses [Google's native Express API](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/start/express-mode/overview) at `https://aiplatform.googleapis.com`, with `x-goog-api-key` authentication. No project ID, region, OAuth token or service-account JSON is needed. Connect checks the key with `countTokens` rather than generating a paid reply. The app checks common candidate model IDs with `countTokens` and lists only the successful checks. Select the chat model yourself after connecting; an unavailable candidate does not block other models. Add an optional model ID under **Advanced**. This is a checked candidate list, not the complete list of models enabled for your account. Model permissions and quota errors are shown when returned by Google.

Candidate discovery refreshes from [Google's public model lifecycle catalog](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/model-versions), excludes retired and non-chat entries, and checks the resulting model IDs against your Express key. New catalog entries can appear without a code update. The public catalog request contains no API key or chat data. It is cached in server memory for six hours; manually clicking **Connect** forces a refresh. If the catalog cannot be fetched or parsed, the interface explicitly indicates use of an older cache or bundled fallback candidates. The candidates are checked again per connection; a token-count check is not a guarantee of generation access or quota. The publisher model-list API requires OAuth for Express-key-only requests and is not treated as an account catalog.

The Express adapter converts system prompts, multi-turn history, uploaded images, optional generation settings, and function tools into native Gemini requests. Native SSE and JSON responses are converted for the chat interface, preserving thoughts, token/cache usage, finish reasons, and signed tool-call history. Streaming replies are displayed as chunks arrive and saved when generation finishes, stops or is interrupted. Express requests use the website server relay, including when the key is kept only in page memory. AI Studio and Express keys belong to separate connection types.

Google Gemini is supported through [Google's official OpenAI compatibility endpoint](https://ai.google.dev/gemini-api/docs/openai) at `https://generativelanguage.googleapis.com/v1beta/openai/`. Model discovery and streaming chat use the same connection flow. The client fetches available models instead of hardcoding model names. Select a saved connection and click **Delete connection** to remove it and its saved key; existing conversations are kept.

Compatibility depends on the API protocol and the features exposed by the server. This client does not support every API format or authenticate with every provider.

| Capability | Support |
| --- | --- |
| Model discovery | `GET /v1/models` for compatible APIs; Express checks candidate model IDs and lists successful connection checks |
| Chat | `POST /v1/chat/completions`, streaming SSE and non-streaming JSON |
| Authentication | Optional `Authorization: Bearer <key>` |
| Base URLs | HTTP/HTTPS, root URLs, `/v1` URLs, and reverse-proxy path prefixes |
| Sampling | Temperature, Top P, presence/frequency penalties, seed, stop sequences, and manual output limits |
| Extended parameters | Top K, repeat penalty, JSON object output, reasoning effort, and extra request JSON, when supported by the server |
| Images | Base64 image content in `image_url` messages; requires a vision-capable model and API |
| Text attachments | Text embedded in the chat request; no separate file-upload API |
| Reasoning | Common reasoning fields, structured reasoning text, and `<think>` / `<thinking>` tags |
| Tool calls | Function/tool definitions and manually submitted tool results; no automatic tool execution |
| Embeddings | A test interface for `POST /v1/embeddings` |
| Usage | Input/output tokens and cache-hit statistics when returned by the API; output estimates are marked with `≈` |
| LM Studio management | Model information, load/unload, download, and download status through `/api/v1/models` and its management endpoints |
| LM Studio load settings | Context length, batch size, Flash Attention, KV-cache offloading, and expert count, when exposed by the server |

Sampling overrides and output-token limits are **off by default**. No `max_tokens` or `max_completion_tokens` limit is added unless you explicitly configure one. History trimming is also off by default.

Some APIs reject `stream_options.include_usage`; disable **Include usage** for those servers. API-specific parameters may require **Extra parameters**, and unsupported fields can still be rejected by the server.

### Current limits

- No native OpenAI Responses API, Anthropic Messages API, standard Vertex project/region OAuth adapter, or Azure-specific API-key/query-parameter adapter. Vertex Express uses native Gemini generation; AI Studio uses Google's official OpenAI compatibility endpoint. Other compatible Chat Completions gateways may work if they expose the required endpoints.
- No OAuth login, custom authentication headers, automatic agents/MCP execution, audio/video APIs, image generation, or PDF parsing.
- Context-window and current load information are read from LM Studio's native API. Standard chat APIs often do not expose their active server settings.
- Cache statistics display what the API reports; this client does not enable or control server-side caching.
- Protocol behavior is covered by local mock-server tests. Individual providers and models have not all been tested with live credentials.

## Features

- Multiple API connections, model search, chat history, import/export, attachments, and light/dark themes.
- Streaming responses, stop/retry, edit/regenerate, reasoning display, and received-token counters.
- Markdown is rendered during streaming with the same layout used after completion. The question is saved before requesting the model; output stays in memory until completion, stop, or interruption. Chat titles are ordered by their latest assistant output time, independently of which chat is selected.
- Open history at the beginning of the latest assistant reply. Browse other chats/pages during generation, with per-chat spinners, drafts, concurrent requests, and independent stop controls.
- Sending a question opens its new assistant reply immediately, including after long prompts. Rename chats from the sidebar, copy the first user message from the top bar, and distinguish right-side user messages from assistant replies.
- Parameter presets, system prompts, request previews, and per-model shared settings.
- LM Studio model management when its native management API is available.

## Server storage and Nginx deployment

Each conversation is saved as its own JSON file. Ungrouped chats live in data/conversations/; projects have independent data/projects/<project-id>/project.json metadata and conversations/ directories. The workspace.json file stores the global index, connection profiles, saved API keys, and presets. Each project records its relative directory path, which stays stable after a rename. Model settings remain in data/model-configs.json. The sidebar initially fetches at most 15 conversation titles across all expanded project folders and Ungrouped combined; project names do not count toward this limit. Opening a folder prioritizes its entries in the shared budget. Load more adds 15 entries and runs only on click. Expanded folders, the loaded limit, search, sidebar scroll, and the active chat are saved on the server and restored on reload. Message bodies are fetched only when opening a chat, and only changed chats/settings are submitted on save. Desktop users can drag a chat entry or the right-hand chat title into a folder or back to Ungrouped; the move button also remains available.

The browser keeps the current UI state in memory and does not write new chats or keys to localStorage/sessionStorage. Saved keys are stored per connection ID and are never returned by workspace APIs. Connections sharing an API address can have different keys. A blank key field preserves the saved key; unchecking **Save key on server** avoids persisting a typed key; a running generation holds it only in server memory until that request ends. Saved keys are injected by the server relay.

Different browsers visiting the same server use the same workspace. This version has no login or per-user separation. Saved keys are plain text in the server data file. Requests send content and credentials to the configured API; proxy mode also passes them through this server. Exported conversation backups do not include API keys.

For a Git-managed server, run `npm start` from the clone and proxy the site to Node. The generic systemd and Nginx examples use `/opt/lumen`, `/var/lib/lumen`, port `4177`, and service name `lumen`; adapt them to your environment. Keep machine-specific settings outside the checkout. Future updates use `git pull --ff-only origin main` followed by a restart of your service; Git does not restart the application automatically. No build or archive is required, and the persistent data directory is retained across updates. A standalone `dist/` build remains optional; see [the deployment guide](deploy/README.md) and [Nginx configuration](deploy/nginx.conf).

Set LUMEN_DATA_DIR to select a persistent server data directory; its default is the project's data/ directory. Keep and back up this directory across updates and restarts. Run one Node instance against it. Changed conversation/project files are written atomically with revision checks and a recovery journal. Concurrent chat/connection edits save conflict copies, and edits after remote deletion save recovery copies. Idle pages poll revisions every three seconds without loading all messages, preserving drafts and the local view. Model requests wait for the question to be saved; output is written when generation completes, stops, or fails, and unsaved changes trigger the browser's leave-page prompt. Streaming chunks do not trigger disk writes, and unrelated saves exclude unfinished output. Total workspace save size is limited to 128 MiB; saving failures remain visible with retry support.

Use **Settings → Data → Import legacy browser data** to copy this browser's old records or presets to the server. After a successful save, migrated Lumen browser entries are removed; failed imports retain them. Opening the new version never automatically replaces server records with old local records. Chat JSON import/export also preserves project membership. Earlier single-file JSON data migrates automatically, keeping workspace.json.v1.bak intact. Create a project with the current chat, every chat in the selected group, or an empty conversation; moving chats changes their disk location. Deleting a project moves its conversations to Ungrouped.

The browser-only version is preserved on the [always-local-save branch](https://github.com/ruitong23/WebChat-withAnyApi/tree/always-local-save).

## Development

```sh
npm start
npm test
```

`src/` contains the frontend, relay, and shared-settings store. `scripts/dev.mjs` runs the local Node server. Optional browser checks require Playwright and Chrome. Run npm run test:server for cross-browser storage, service restart, and reverse-proxy checks; npm run test:scroll checks desktop and mobile scrolling. Run npm run test:projects for project creation, moving files, bulk grouping, backup round-trips, and mobile navigation. Run npm run test:paging for a shared 15-title initial load and independent folder pages, lazy body loading, restored folder expansion, incremental saves, and real drag-and-drop with 60 conversations.

`npm run build` creates a self-contained Node deployment in `dist/`, including `public/`, `server/`, and Nginx/systemd examples. `npm run validate` checks its paths and JavaScript syntax. No npm dependencies are needed at runtime.

`npm run test:sync` exercises same-address credentials, secret-free responses, live synchronization, conflict copies, presets-only import, unsaved protection, and service configuration against local mock APIs.

`npm run test:generation` checks desktop/mobile navigation during generation, per-chat activity, concurrent streams, drafts, connection/model isolation, project moves, conflict copies, and saved output after reload.

`npm run test:chat-actions` checks long-prompt reply positioning, chat renaming and persistence, first-user-message copy, and right-side user avatars on desktop and mobile.

`npm run test:streaming` checks deferred output saves, incremental Markdown layout, safe rendering, stable reading position at completion, and sidebar order based on the latest output rather than clicks.

This is an independent client and is not an official LM Studio product.


### RP 资料选择（rp 分支）

聊天框右下角的“资料选择”打开独立右侧菜单。开启总开关后，默认自动识别世界；也可导入 JSON 文件夹、手动限定资料库，分别启停背景/场景/角色，并按条目关闭读取或固定常驻。需要在后续消息或新对话中持续使用的角色可手动固定。自动匹配不使用额外模型调用。

选择在当前网页中跨新对话沿用，并单独保存在服务器供刷新后恢复；不会修改 system prompt、预设或模型参数。菜单可预览下次将载入的条目和节选，实际发给模型的资料会随每次回复保存，关闭或更改资料不会改写历史记录。“允许读取”控制检索权限，“固定”让条目持续加入请求。自动模式按当前提问匹配名称、别称和背景主题。对话里提过的世界用于限定检索范围。明确提出选角时会补充候选卡。命中的节选附在用户原话后，没有命中时直接发送原话。需要排除其他世界时可切换“手动限定资料库”。关闭分类或单条资料仍会阻止读取。旧版本未保存匹配模式的选择会按自动模式读取，保留原有禁用与固定条目。菜单使用覆盖层，不挤压聊天区域。

导入支持当前结构的 `人物信息/作品/*.json`、`世界信息/作品/*.json` 和独立场景，以及包含场景/机构/NPC 分组的集合文件；不是 SillyTavern 全格式兼容导入器。索引、校验报告、schema、完整合集和空白状态模板默认跳过。按世界与条目 ID 去重，完整场景优先于索引摘要。人物长资料按身份、性格、说话方式、历史、知情边界等分配节选额度，避免历史挤掉性格。长条目有明确“节选”标记，可在菜单查看实际文本。

私人资料及选择位于工作空间数据目录旁的 `lore/`，不在网页静态目录中。每个资料库独立 JSON，保留导入原文；默认选择独立 `selection.json`。备份时包含整个数据目录，不提交私人资料到 Git。也可在服务器执行 `node scripts/import-lore.mjs /path/to/settings /path/to/data`（运行中的服务需重启以重新读取 CLI 导入内容）。后端完成检索和请求注入，继续支持离线、关页后生成。菜单选择改变只影响后续请求。

资料作为本轮用户消息中的独立参考区发送，原 system prompt 保持在请求开头。模型只接收本轮选中的资料。识别出单个世界后，后端从该库读取世界入口、年代与历史、当前局势、势力和日常等已收录资料。未命中或固定人物时直接提供最多三份人物卡，并在预算允许时附上其他人物和地点速览。近期消息中的具体姓名和地点仍会匹配更详细的条目。菜单可查看实际载入的资料。素材内的模拟引导与原始资料仍保存在资料库中，内置模拟规则不再随世界入口自动发送。
