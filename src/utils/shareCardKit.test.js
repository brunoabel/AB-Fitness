import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_W, CARD_H, CARD_FEED_H, getCardDimensions, formatVolume, shortDatePt } from './shareCardKit.js';

describe('shareCardKit · base comum', () => {
  it('devolve dimensões Story 1080x1920 por omissão e Feed 1080x1080 para feed/post', () => {
    assert.deepEqual(getCardDimensions(), { width: CARD_W, height: CARD_H, isStory: true });
    assert.deepEqual(getCardDimensions('story'), { width: 1080, height: 1920, isStory: true });
    assert.deepEqual(getCardDimensions('feed'), { width: 1080, height: CARD_FEED_H, isStory: false });
    assert.deepEqual(getCardDimensions('post'), { width: 1080, height: 1080, isStory: false });
  });

  it('formata volume em kg abaixo de 1000 e em toneladas com vírgula a partir de 1000', () => {
    assert.deepEqual(formatVolume(840), { value: '840', unit: 'kg' });
    assert.deepEqual(formatVolume(6840), { value: '6,8', unit: 't' });
    assert.deepEqual(formatVolume(0), { value: '0', unit: 'kg' });
  });

  it('formata datas curtas em português de Portugal', () => {
    assert.equal(shortDatePt(new Date(2026, 11, 1)), '1 dez 2026');
    assert.equal(shortDatePt(new Date(2026, 0, 15)), '15 jan 2026');
  });
});
