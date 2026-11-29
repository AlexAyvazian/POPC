import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIGNATURES_PER_PAGE,
  signatureSlot,
  requiredPageCount
} from '../assets/js/open-letter-layout.js';

test('signatures start on PDF page 2 and fill two columns left then right',()=>{
  assert.equal(SIGNATURES_PER_PAGE,52);
  assert.deepEqual(signatureSlot(0),{pageIndex:1,row:0,column:0});
  assert.deepEqual(signatureSlot(1),{pageIndex:1,row:0,column:1});
  assert.deepEqual(signatureSlot(2),{pageIndex:1,row:1,column:0});
  assert.deepEqual(signatureSlot(3),{pageIndex:1,row:1,column:1});
  assert.deepEqual(signatureSlot(51),{pageIndex:1,row:25,column:1});
  assert.deepEqual(signatureSlot(52),{pageIndex:2,row:0,column:0});
});

test('later pages stay untouched until every earlier signature slot is full',()=>{
  assert.deepEqual(signatureSlot(103),{pageIndex:2,row:25,column:1});
  assert.deepEqual(signatureSlot(104),{pageIndex:3,row:0,column:0});

  assert.equal(requiredPageCount(3,0),3);
  assert.equal(requiredPageCount(3,1),3);
  assert.equal(requiredPageCount(3,52),3);
  assert.equal(requiredPageCount(3,53),3);
  assert.equal(requiredPageCount(3,104),3);
  assert.equal(requiredPageCount(3,105),4);
  assert.equal(requiredPageCount(3,156),4);
  assert.equal(requiredPageCount(3,157),5);
});
