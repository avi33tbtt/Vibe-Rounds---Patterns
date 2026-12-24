const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkTracks } = require('./tracks.js');

const events = [{ ref: 1, name: 'dx', class: 'clinical condition' }, { ref: 3, name: 'lab', kind: 'investigation' }];

test('a track with an unknown operation or element, or a repeated title, is refused', () => {
  const reply = (operation, refs, title = 'A question') => JSON.stringify({ tracks: [{ title, why: 'It matters.', operation, refs }] });
  assert.equal(checkTracks(reply('lab_spread', [3]), events).length, 1);
  assert.equal(checkTracks(reply('care_path', []), events).length, 1);
  assert.equal(checkTracks(reply('delete_all', []), events), null);
  assert.equal(checkTracks(reply('lab_spread', [2]), events), null);
  assert.equal(checkTracks(reply('lab_spread', [1]), events), null);
  assert.equal(checkTracks(reply('order', [1]), events), null);
  assert.equal(checkTracks(reply('lab_spread', [3]), events, ['a question']), null);
});
