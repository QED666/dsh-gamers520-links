import { extractFromSource } from './lib/extract.js';

export const name = 'gamers520-links';
export const inject = ['tools'];

const OUTPUT = {
  schema: { type: 'object', additionalProperties: true },
  render(_args, value) {
    return [{ type: 'text', text: JSON.stringify(value, null, 2) }];
  },
};

export function apply(ctx) {
  ctx.effect(() => ctx.tools.register({
    name: 'gamers520_links',
    description: '只读：抓取 520.gamers520.com 资源页，从二维码图片的 data 参数里取出百度/夸克/迅雷网盘直链和提取码。不下载文件、不登录、不转存。用户发来该站资源页链接或编号、想要直链或免扫码保存时调用。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        source: {
          type: 'string',
          description: '资源页链接（如 https://520.gamers520.com/48787.html）或纯数字页面编号（如 48787）。',
        },
      },
      required: ['source'],
    },
    output: OUTPUT,
    execute: async (args) => {
      try {
        const result = await extractFromSource(args?.source);
        return { ok: true, ...result };
      } catch (error) {
        return {
          ok: false,
          code: error?.code ?? 'ERROR',
          error: error?.message ?? String(error),
        };
      }
    },
  }));
}
