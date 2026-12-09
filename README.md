[![Unui Logo](./assets/logo.png)](https://unui.ai/)

# Unui Community

[简体中文](./README.zh-CN.md) · **English**

Manage local projects, chat with models, and create images and videos in one desktop workspace.

[**Unui API Gateway**](https://unui.ai/) · [API docs](https://unui.ai/docs.html) · [Quick start](#quick-start) · [Connect a chat model](#connect-a-chat-model)

Unui Community is an open-source desktop client built with Electron. It stores projects and preferences in a separate local profile. Connect to the [Unui API Gateway](https://unui.ai/), another OpenAI Chat Completions-compatible service, or a model running on your machine.

## Quick start

We recommend Node.js 24, npm, and pnpm 10.8.1. From the project root, install dependencies, build the app, and launch it.

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm start
```

The first installation and build require internet access to download dependencies, Electron, and platform-specific tools. Harness uses a separate dependency lockfile.

You can launch the app before configuring a model. To use chat, quit the app and follow the steps below to relaunch it with your model settings.

## Connect a chat model

### Use the Unui API Gateway

1. Visit the [Unui API Gateway](https://unui.ai/) to get an API key and an available model ID.
2. Copy the full endpoint URL from the [Chat Completions docs](https://unui.ai/docs.html?topic=text#chat). If the docs list the base URL and endpoint path separately, join them and make sure `/v1` appears only once.
3. Run the following commands in Bash or Zsh from the project root. Enter your settings when prompted. The terminal hides your API key as you type.

```sh
(
  printf 'Full Chat Completions URL: '
  read -r UNUI_CHAT_URL
  printf 'Model IDs (comma-separated): '
  read -r UNUI_MODELS
  printf 'API key: '
  read -rs UNUI_CHAT_KEY
  printf '\n'
  export UNUI_CHAT_URL UNUI_MODELS UNUI_CHAT_KEY
  pnpm start
)
```

These settings apply only to this launch. The client reads the following environment variables at startup. Restart the app to pick up changes.

| Variable | Purpose |
| --- | --- |
| `UNUI_CHAT_URL` | Required for chat. Enter the full endpoint URL. The gateway homepage or API base URL alone is insufficient. |
| `UNUI_MODELS` | Required for chat. Enter one or more supported model IDs separated by commas. |
| `UNUI_CHAT_KEY` | Enter the API key if your provider requires one. The client adds the `Bearer` prefix automatically. |

Configure providers for **image and video models** separately in Settings. The variables above apply only to chat.

### Use a local model

This example assumes your local server listens on port `8080` and serves a model named `local-model`. Replace the port and model ID with your own values.

```sh
UNUI_CHAT_URL=http://127.0.0.1:8080/v1/chat/completions \
UNUI_MODELS=local-model \
pnpm start
```

## Data and security

- Remote endpoints require HTTPS. HTTP is allowed only for loopback addresses. Endpoint URLs must contain no credentials, query strings, or fragments.
- Model providers receive the content you send them. Keep API keys out of source files, URLs, and build artifacts.
- Plugins and tools may run with your local user privileges. Use only services and plugins you trust.

The community edition ships as source code only. It excludes hosted backend services, accounts, payments, cloud sync, remote image history, the online extension catalog, diagnostic uploads, automatic releases, and signing credentials.

## Development and checks

After the first build, run `pnpm dev` to start development mode. Run the TypeScript check and local model configuration tests with the following commands.

```sh
pnpm exec tsc --noEmit -p tsconfig.app.json
node --test scripts/local-models.test.mjs
```

## Credits and references

- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) provides the agent loop, conversation interface, and layout for the coding workspace. Unui incorporates MIT-licensed source from version `0.2.2-rc.5`. See the [Harness notice](./harness/NOTICE.md) for the exact revision and integration details.
- [Nomi](https://github.com/aqm857886159/Nomi) is an open-source, local-first AI video studio. Its approach to shot planning, keyframe generation, and timeline editing offers a useful reference for understanding the Unui video workspace.

## License

Unui Community is licensed under [AGPL-3.0-only](./LICENSE). Community changes include a separate local profile, configurable chat endpoints, removal of hosted integrations, and a standalone build process.

Preserve upstream notices when redistributing the project. See the [Harness notice](./harness/NOTICE.md) and [upstream license](./harness/source/LICENSE).
