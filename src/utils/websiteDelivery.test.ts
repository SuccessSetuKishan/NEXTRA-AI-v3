import test from 'node:test';
import assert from 'node:assert/strict';
import {
  looksLikeWebsiteBuildIntent,
  matchCategoryFromText,
  sanitizeHttpUrl,
} from './websiteDelivery';

test('sanitizeHttpUrl accepts http/https URLs and blocks unsafe schemes', () => {
  assert.equal(sanitizeHttpUrl('https://mybakery.in'), 'https://mybakery.in/');
  assert.equal(sanitizeHttpUrl('http://localhost:4000/app'), 'http://localhost:4000/app');
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeHttpUrl('not-a-url'), '');
  assert.equal(sanitizeHttpUrl(''), '');
});

test('matchCategoryFromText resolves English, Hinglish, and Hindi business categories', () => {
  assert.equal(matchCategoryFromText('mujhe ecommerce website banwani hai')?.categoryId, 'ecommerce');
  assert.equal(matchCategoryFromText('restaurant ki site chahiye')?.categoryId, 'restaurant');
  assert.equal(matchCategoryFromText('I need a hospital website')?.categoryId, 'healthcare');
  assert.equal(matchCategoryFromText('ज्वेलरी वेबसाइट दिखाइए')?.categoryId, 'jewellery');
  assert.equal(matchCategoryFromText('mujhe property dealer site banwani hai')?.categoryId, 'realestate');
  assert.equal(matchCategoryFromText('shaadi invitation website')?.categoryId, 'events');
  assert.equal(matchCategoryFromText('hello how are you'), null);
});

test('looksLikeWebsiteBuildIntent detects build/browse intent across languages', () => {
  assert.equal(looksLikeWebsiteBuildIntent('hme website build krvani hai bakery'), true);
  assert.equal(looksLikeWebsiteBuildIntent('show me gym demos'), true);
  assert.equal(looksLikeWebsiteBuildIntent('मुझे स्कूल की वेबसाइट बनवानी है'), true);
  assert.equal(looksLikeWebsiteBuildIntent('thanks'), false);
});
