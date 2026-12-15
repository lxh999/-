import test from 'node:test';
import assert from 'node:assert/strict';
import { describeCaptionHint, unsupportedTwitchPageMessage } from '../src/content/captions.js';

test('Twitch schedule and list pages are rejected with a page-specific explanation', () => {
  const schedule = unsupportedTwitchPageMessage('www.twitch.tv', '/xqc/schedule');
  assert.match(schedule, /直播时间表页/);
  assert.match(schedule, /没有正在播放的直播/);
  assert.match(schedule, /AI 听译/);

  assert.match(unsupportedTwitchPageMessage('twitch.tv', '/xqc/schedule/'), /直播时间表页/);
  assert.match(unsupportedTwitchPageMessage('www.twitch.tv', '/directory/game'), /列表或资料页/);
  assert.match(unsupportedTwitchPageMessage('www.twitch.tv', '/xqc/videos'), /列表或资料页/);
  assert.match(unsupportedTwitchPageMessage('www.twitch.tv', '/xqc/about'), /列表或资料页/);

  // Watch pages and other hosts are allowed through.
  assert.equal(unsupportedTwitchPageMessage('www.twitch.tv', '/xqc'), '');
  assert.equal(unsupportedTwitchPageMessage('www.twitch.tv', '/videos/123456'), '');
  assert.equal(unsupportedTwitchPageMessage('www.youtube.com', '/xqc/schedule'), '');
  assert.equal(unsupportedTwitchPageMessage('example.com', '/schedule'), '');
});

test('Twitch live/VOD pages without cue data explain that Twitch has no automatic captions', () => {
  const tip = describeCaptionHint({ host: 'www.twitch.tv', visible: 1, playing: 1, audible: 1 });
  assert.equal(tip.code, 'twitch_no_captions');
  assert.equal(tip.tone, 'warn');
  assert.match(tip.short, /Twitch 默认没有自动字幕/);
  assert.match(tip.short, /AI 听译/);
  assert.match(tip.message, /预览视频/);
  assert.match(tip.message, /AI 听译/);
});

test('YouTube hint keeps pointing at the CC button', () => {
  const tip = describeCaptionHint({ host: 'www.youtube.com', visible: 1, playing: 1, audible: 1 });
  assert.equal(tip.code, 'youtube_cc');
  assert.equal(tip.tone, 'info');
  assert.match(tip.message, /打开 CC/);
});

test('muted or paused preview videos are distinguished from playing videos without tracks', () => {
  const mutedPreview = describeCaptionHint({
    host: 'example.com',
    visible: 1,
    playing: 1,
    audible: 0,
    withCaptionTracks: 0,
    hasDomCaptions: false,
  });
  assert.equal(mutedPreview.code, 'preview_or_paused');
  assert.equal(mutedPreview.tone, 'warn');
  assert.match(mutedPreview.short, /静音\/暂停的预览视频/);
  assert.match(mutedPreview.message, /暂停或静音状态/);

  const paused = describeCaptionHint({ host: 'example.com', visible: 1, playing: 0, audible: 1 });
  assert.equal(paused.code, 'preview_or_paused');

  const noTrack = describeCaptionHint({
    host: 'example.com',
    visible: 1,
    playing: 1,
    audible: 1,
    withCaptionTracks: 0,
    hasDomCaptions: false,
  });
  assert.equal(noTrack.code, 'no_caption_track');
  assert.equal(noTrack.tone, 'warn');
  assert.match(noTrack.message, /没有可用的字幕轨/);
  assert.match(noTrack.message, /AI 听译/);
});

test('tracks or DOM captions that exist but have no cue yet stay informative', () => {
  const withTrack = describeCaptionHint({
    host: 'example.com',
    visible: 1,
    playing: 1,
    audible: 1,
    withCaptionTracks: 1,
    hasDomCaptions: false,
  });
  assert.equal(withTrack.code, 'waiting_cues');
  assert.equal(withTrack.tone, 'info');

  const withDom = describeCaptionHint({
    host: 'example.com',
    visible: 1,
    playing: 1,
    audible: 1,
    withCaptionTracks: 0,
    hasDomCaptions: true,
  });
  assert.equal(withDom.code, 'waiting_cues');

  const noVisible = describeCaptionHint({ host: 'example.com', visible: 0 });
  assert.equal(noVisible.code, 'waiting_cues');
});
