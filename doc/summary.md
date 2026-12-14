#### 功能模块
- **账号管理**：提供用户注册、登录、密码修改、忘记密码等功能。
- **用户信息管理**：支持用户信息的获取和更新。
- **验证码服务**：支持邮箱和短信验证码的发送与验证。

#### 技术栈
- **后端框架**：Fastify
- **数据库**：Sequelize（支持多种数据库）
- **认证**：JWT（JSON Web Token）
- **密码加密**：bcryptjs
- **工具库**：Lodash、Day.js

#### 核心模块
- **models**：定义数据模型（用户、账号、验证码等）。
- **services**：业务逻辑层，处理核心功能。
- **controllers**：API接口层，定义路由和请求处理。

#### 项目特点
- 模块化设计，易于扩展和维护。
- 支持多租户功能。
- 提供详细的错误处理和日志记录。
- `/account/*`（注册登录等）schema 带 `'x-mcp-deny': true`，配合 `@kne/fastify-mcp` 不进入 MCP catalog / allowlist；`/user/getUserInfo` 等用户信息接口不禁用；导出 `withMcpDeny`。