import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pageCount, wrappedPage} from '../assets/reviews.js';
const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const section = home.match(/<section class="section alt" id="customer-reviews"[\s\S]*?<\/section>/)[0];
test('six user-supplied five-star reviews are in static HTML, with unique names and Google attribution', () => {
  const reviews = [...section.matchAll(/<article class="testimonial-card carousel-review"[\s\S]*?<\/article>/g)].map(m => m[0]);
  assert.equal(reviews.length, 6);
  for (const [i, name] of ['John Flemal','Tom Hurley','John Guerrera','Anonymous','Matt','Mike Karls'].entries()) {
    assert.ok(reviews[i].includes('<h3>'+name+'</h3>'));
    assert.match(reviews[i], /aria-label="5 out of 5 stars">★★★★★/);
    assert.match(reviews[i], /Google review/);
    assert.match(reviews[i], /<blockquote>/);
  }
  assert.equal((section.match(/<details class="review-expand">/g)||[]).length,5);
  assert.match(section,/Google rating · 39 reviews/);
  assert.match(section,/As of December 2026/);
  assert.match(section,/Read All Google Reviews/);
  assert.match(section,/Leave a Review/);
  assert.doesNotMatch(section, /<iframe|<script/);
});
test('review pager wraps and produces two, three, or six pages', () => {
  for (const [size, pages] of [[3,2],[2,3],[1,6]]) {
    assert.equal(pageCount(6,size),pages);
    assert.equal(wrappedPage(-1,pages),pages-1);
    assert.equal(wrappedPage(pages,pages),0);
  }
});
