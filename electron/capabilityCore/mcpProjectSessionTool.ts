const selectionSchema = Object.freeze({
  type: 'object',
  properties: Object.freeze({
    projectSelectionHandle: Object.freeze({ type: 'string', minLength: 1, maxLength: 200, description: '创建项目或读取项目列表得到的短句柄。' }),
    bootstrap: Object.freeze({
      type: 'object',
      properties: Object.freeze({
        mode: Object.freeze({ type: 'string', enum: Object.freeze(['current_project']) }),
      }),
      required: Object.freeze(['mode']),
      additionalProperties: false,
    }),
  }),
  additionalProperties: false,
})

/** Generic project-session MCP surface. It is deliberately outside generation rollout policy. */
export const MCP_PROJECT_SESSION_TOOL = Object.freeze({
  name: 'ovia_session_open',
  title: '打开项目安全会话',
  description: '只选一种方式。新建或列出项目后只传 projectSelectionHandle；要使用桌面当前打开的项目时只传 bootstrap。返回的 leaseHandle 供后续工具原样使用。',
  inputSchema: selectionSchema,
  runtimeInputSchema: Object.freeze({ ...selectionSchema, minProperties: 1, maxProperties: 1 }),
  method: 'ovia_session_open',
  build: (args: Record<string, unknown>) => ({
    ...(typeof args.projectSelectionHandle === 'string'
      ? { projectSelectionHandle: args.projectSelectionHandle }
      : {}),
    ...(args.bootstrap !== undefined ? { bootstrap: args.bootstrap } : {}),
  }),
})
