import test from 'node:test';
import assert from 'node:assert/strict';
import {getPracticeCourse} from '../practice-library.js';
import {clarifyQuestionWording} from '../question-language.js';
test('随机呈现的栈、队列与前缀和题给齐自身所需定义',()=>{
 const ds=getPracticeCourse('structures').questions,c=getPracticeCourse('programming').questions;
 for(const id of ['P3-structures-3-92','P3-structures-3-94','P3-structures-3-96']){
  const q=ds.find(q=>q.id===id);assert.ok(q.revision>=2);assert.ok(!/同上|同约定|沿用/.test(q.stem));
 }
 assert.ok(ds.find(q=>q.id==='P3-structures-3-94').stem.includes('typedef struct Node{int v;struct Node *next;}Node;'));
 assert.ok(clarifyQuestionWording(ds.find(q=>q.id==='P3-structures-3-96')).stem.includes('留一个位置不用'));
 const q=c.find(q=>q.id==='P3-programming-6-60');assert.ok(q.stem.includes('s[0]=0'));assert.ok(!q.stem.includes('上一题'));
 assert.ok(ds.find(q=>q.id==='P3-structures-3-99').model.includes('(long long)rear'));
});

test('改写用常用术语，同题的答案和历史版本仍可读取',()=>{
 const active=getPracticeCourse('structures').questions;
 const complexity=clarifyQuestionWording(active.find(q=>q.id==='P4-structures-1-S-009'));
 assert.match(complexity.stem,/时间复杂度/);
 assert.equal(complexity.options[complexity.answer], 'Θ(1)');
 const id='P4-structures-1-F-017';
 const canonical=active.find(q=>q.id===id),resize=clarifyQuestionWording(canonical);
 assert.match(resize.stem,/把总写入次数除以 n/);
 assert.deepEqual(resize.answers,[['15'],['24'],['Θ(1)','Theta(1)']]);
 assert.match(canonical.stem,/摊还/);
 const older=getPracticeCourse('structures',{questionRevisions:{[id]:1}}).questions.find(q=>q.id===id);
 assert.equal(clarifyQuestionWording(older),older);
 assert.equal(older.revision??1,1);
});

test('只有子表的广义表问法与“能，例如(())”的选项一致',()=>{
 const raw=getPracticeCourse('structures').questions.find(q=>q.id==='P4-structures-5-S-016');
 const shown=clarifyQuestionWording(raw);
 assert.match(shown.stem,/可以有元素吗/);
 assert.match(shown.options[shown.answer],/^能，例如\(\(\)\)/); assert.ok(shown.options[shown.answer].includes('长度为1'));
});
