import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeHtmlEntities, normalizeSource, providerOf, extractLinksFromHtml } from '../lib/extract.js';

const SAMPLE = `<html><head><title>A312060-白嫖者联盟-游戏小乐园</title></head><body>
<div class="bdp-container"><div class="bdp-grid">
<div class="bdp-card bdp-baidu"><div class="bdp-card-title">百度网盘扫码</div><div class="bdp-qrcode-box"><img decoding="async" src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&#038;data=https%3A%2F%2Fpan.baidu.com%2Fs%2F1vNIZxej6QahoCEKGMm7TuQ%3Fpwd%3Dnsvi" alt="百度网盘二维码" /></div><div class="bdp-pwd-box">提取码: <strong>nsvi</strong></div></div>
<div class="bdp-card bdp-quark"><div class="bdp-card-title">夸克网盘扫码</div><div class="bdp-qrcode-box"><img decoding="async" src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https%3A%2F%2Fpan.quark.cn%2Fs%2F1cb1b9f8321c%3Fpwd%3Dq4nl" alt="夸克网盘二维码" /></div><div class="bdp-pwd-box">手机夸克App扫码</div></div>
<div class="bdp-card bdp-xunlei"><div class="bdp-card-title">迅雷网盘扫码</div><div class="bdp-qrcode-box"><img decoding="async" data-src='https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https%3A%2F%2Fpan.xunlei.com%2Fs%2FVP9B6n1rKpcNWKIp0KBHj0F3A1%3Fpwd%3Ddfrj' alt="迅雷网盘二维码"></div><div class="bdp-pwd-box">手机迅雷App扫码</div></div>
</div></div>
<img src="https://api.qrserver.com/v1/create-qr-code/?data=javascript%3Aalert(1)" alt="bad">
<img src="https://example.com/pixel.png?data=https%3A%2F%2Fpan.baidu.com%2Fs%2Ffake" alt="not qr">
</body></html>`;

test('decodeHtmlEntities handles the numeric ampersand used by the site', () => {
  assert.equal(decodeHtmlEntities('a&#038;b&amp;c'), 'a&b&c');
});

test('normalizeSource accepts an ID or a canonical resource URL', () => {
  assert.deepEqual(normalizeSource('48787'), { id: '48787', url: 'https://520.gamers520.com/48787.html' });
  assert.deepEqual(normalizeSource('https://520.gamers520.com/48787.html?utm=1#top'), { id: '48787', url: 'https://520.gamers520.com/48787.html' });
  assert.deepEqual(normalizeSource('520.gamers520.com/48787.html'), { id: '48787', url: 'https://520.gamers520.com/48787.html' });
});

test('normalizeSource rejects other hosts, paths and schemes', () => {
  for (const bad of ['https://example.com/48787.html', 'https://520.gamers520.com/', 'https://520.gamers520.com/48787.html/extra', 'javascript:alert(1)', '', '   ']) {
    assert.throws(() => normalizeSource(bad), (error) => error.code === 'BAD_SOURCE' || error.code === 'BAD_HOST' || error.code === 'BAD_PATH');
  }
});

test('providerOf maps the three cards', () => {
  assert.equal(providerOf('https://pan.baidu.com/s/x?pwd=a'), '百度网盘');
  assert.equal(providerOf('https://pan.quark.cn/s/x?pwd=a'), '夸克网盘');
  assert.equal(providerOf('https://pan.xunlei.com/s/x?pwd=a'), '迅雷网盘');
});

test('extractLinksFromHtml reads the QR data parameter and ignores non-QR images', () => {
  const result = extractLinksFromHtml(SAMPLE);
  assert.equal(result.title, 'A312060');
  assert.equal(result.links.length, 3);
  assert.deepEqual(result.links.map((item) => item.provider), ['百度网盘', '夸克网盘', '迅雷网盘']);
  assert.deepEqual(result.links.map((item) => item.pwd), ['nsvi', 'q4nl', 'dfrj']);
  assert.equal(result.links[0].url, 'https://pan.baidu.com/s/1vNIZxej6QahoCEKGMm7TuQ?pwd=nsvi');
  assert.equal(result.links[2].url, 'https://pan.xunlei.com/s/VP9B6n1rKpcNWKIp0KBHj0F3A1?pwd=dfrj');
});

test('extractLinksFromHtml reports NO_LINKS when the page has no QR cards', () => {
  assert.throws(() => extractLinksFromHtml('<html><title>x</title><body>no cards</body></html>'), (error) => error.code === 'NO_LINKS');
});
