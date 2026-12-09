[![Unui Logo](./assets/logo.png)](https://unui.ai/)

# Unui Community

**简体中文** · [English](./README.md)

在一个桌面工作区里管理本地项目、与模型对话，完成图像和视频创作。

[**Unui API 中转站**](https://unui.ai/) · [API 文档](https://unui.ai/docs.html) · [快速开始](#快速开始) · [接入聊天模型](#接入聊天模型)

Unui Community 是基于 Electron 的开源桌面客户端。项目和偏好设置保存在独立的本地配置目录中。你可以通过 [Unui API 中转站](https://unui.ai/) 调用模型，也可以连接其他兼容 OpenAI Chat Completions 的服务或本机模型。

## 快速开始

建议使用 Node.js 24、npm 和 pnpm 10.8.1。进入项目根目录，安装依赖并构建应用。

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm start
```

首次安装和构建需要联网下载依赖、Electron 和平台工具。Harness 使用独立的依赖锁文件。

应用可以直接启动。要使用聊天功能，请先退出应用，再按下方说明配置模型并重新启动。

## 接入聊天模型

### 使用 Unui API 中转站

1. 访问 [Unui 中转站](https://unui.ai/)，准备 API Key 和可用的模型 ID。
2. 查看 [Chat Completions 接口文档](https://unui.ai/docs.html?topic=text#chat)，复制完整请求地址。若文档分别列出服务地址和接口路径，请拼接两者，避免重复添加 `/v1`。
3. 在项目根目录执行以下命令，按提示输入配置。示例适用于 Bash 和 Zsh，输入密钥时终端不会显示字符。

```sh
(
  printf 'Chat Completions 完整地址：'
  read -r UNUI_CHAT_URL
  printf '模型 ID（多个用英文逗号分隔）：'
  read -r UNUI_MODELS
  printf 'API Key：'
  read -rs UNUI_CHAT_KEY
  printf '\n'
  export UNUI_CHAT_URL UNUI_MODELS UNUI_CHAT_KEY
  pnpm start
)
```

这组配置仅对本次启动生效。客户端在启动时读取以下环境变量，修改后需要重启。

| 环境变量 | 用途 |
| --- | --- |
| `UNUI_CHAT_URL` | 聊天必填。填写完整的接口地址，不能只填中转站首页或 API 根地址。 |
| `UNUI_MODELS` | 聊天必填。填写服务支持的模型 ID，多个 ID 用英文逗号分隔。 |
| `UNUI_CHAT_KEY` | 按服务要求填写。只输入密钥，客户端会自动添加 `Bearer` 前缀。 |

**图像和视频模型**需要在应用的「设置」中单独配置服务商。上面的环境变量只用于聊天。

### 使用本机模型

假设本机服务监听在端口 `8080`，并提供名为 `local-model` 的模型，可以这样启动。请按实际情况替换端口和模型 ID。

```sh
UNUI_CHAT_URL=http://127.0.0.1:8080/v1/chat/completions \
UNUI_MODELS=local-model \
pnpm start
```

## 数据与安全

- 远程接口必须使用 HTTPS。仅本机回环地址允许 HTTP。接口地址不能包含凭据、查询参数或片段。
- 模型服务商会收到你提交给它的内容。请勿将密钥写入源码、URL 或构建产物。
- 插件和工具可能以当前用户权限运行。请只连接可信服务、安装可信插件。

社区版仅提供源码，不含托管后端、账号与支付系统、云同步、远程图片历史、在线扩展目录、诊断上传、自动发布通道或签名凭据。

## 开发与检查

完成首次构建后，运行 `pnpm dev` 启动开发模式。以下命令分别执行 TypeScript 类型检查和本地模型配置测试。

```sh
pnpm exec tsc --noEmit -p tsconfig.app.json
node --test scripts/local-models.test.mjs
```

## 项目引用与致谢

- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 为编程工作区提供了智能体执行循环、对话界面和工作区布局等模块。项目集成了其 MIT 许可下的 `0.2.2-rc.5` 版本源码，具体版本和集成范围见 [Harness 声明](./harness/NOTICE.md)。
- [Nomi](https://github.com/aqm857886159/Nomi) 是一款以本地项目为核心的开源 AI 视频创作工具。其分镜规划、关键帧生成和时间线编排流程可作为了解 Unui 视频工作区的参考。

## 许可证

本项目采用 [AGPL-3.0-only](./LICENSE)。社区版的改动包括隔离本地配置、支持自定义聊天接口、移除托管服务集成和提供独立构建流程。

再分发时请保留上游声明，详见 [Harness 声明](./harness/NOTICE.md) 和 [上游许可证](./harness/source/LICENSE)。
