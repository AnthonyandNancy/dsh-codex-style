import { createRequire } from 'node:module';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { apply as applySkillsHost } from './skills-host.js';
import { applyEnvironmentService } from './community-environment.js';
import {
  DEFAULT_NOTIFICATION_RETENTION_DAYS,
  NOTIFICATION_RETENTION_DAYS,
  applyNotificationsHost,
} from './notifications-host.js';

// Host 的 settings 与 schema 必须使用同一运行时，link 安装时尤甚。
async function notificationConfig() {
  const specifier = '@deepseek-ai/schemastery';
  const declare = schema => {
    const notifications = schema?.boolean?.().default(true);
    const retention = schema?.union?.(
      NOTIFICATION_RETENTION_DAYS.map(value => schema.const(value)),
    )?.default(DEFAULT_NOTIFICATION_RETENTION_DAYS);
    const streamingHighlightReveal = schema?.boolean?.().default(true);
    if (typeof notifications?.volatile === 'function'
      && typeof retention?.volatile === 'function'
      && typeof streamingHighlightReveal?.volatile === 'function') {
      return schema.object({
        notifications: notifications.volatile(),
        notificationRetentionDays: retention.volatile(),
        streamingHighlightReveal: streamingHighlightReveal.volatile(),
      });
    }
  };
  for (const anchor of new Set([process.argv[1], process.execPath])) {
    if (typeof anchor !== 'string' || !isAbsolute(anchor)) continue;
    try {
      const resolved = createRequire(anchor)(specifier);
      const config = declare(resolved.default ?? resolved.Schema ?? resolved);
      if (config) return config;
    } catch { /* 尝试当前安装的下一个入口 */ }
  }
  try {
    const resolved = await import(specifier);
    return declare(resolved.default ?? resolved.Schema);
  } catch { /* 旧宿主仍可显示主题和应用内通知。 */ }
}

export const Config = await notificationConfig();

// 自研插件更新已退役：Host 不再注册插件更新 RPC、更新器或安装器。
export const name = 'codex-style';
export const inject = ['profileContext'];
export async function apply(ctx, config) {
  // 外部 profile 与日常手动安装都使用当前 runtime 的 SDK，避免复制或安装另一份宿主。
  const require = createRequire(ctx.profileContext.installAnchor);
  const { Remote, TypertRemoteService } = await import(pathToFileURL(require.resolve('@deepseek-ai/dsh-typert-protocol')).href);
  // 只读运行环境判定：只读受管安装标记与 profileContext，不扫描用户配置、不写文件。
  applyEnvironmentService(ctx, { Remote, TypertRemoteService });
  // 只读技能目录/正文：复用宿主 SkillRegistry，不新增发现、启停或写文件能力。
  applySkillsHost(ctx, { Remote, TypertRemoteService });
  applyNotificationsHost(ctx, { Remote, TypertRemoteService }, { config, settingsSupported: Boolean(Config) });
}
