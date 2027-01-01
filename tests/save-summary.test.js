import {test} from 'node:test';
import assert from 'node:assert/strict';
import {saveSummary} from '../src/save-summary.js';
test('one badge answers whether the work is saved',()=>{
 const text=o=>saveSummary(o).text;
 assert.equal(text({state:'unsaved',blank:true}),'新規');
 assert.equal(text({state:'unsaved'}),'未保存');
 assert.equal(text({state:'unsaved',draft:'下書き保存中…'}),'未保存');
 assert.equal(text({state:'unsaved',draft:'下書き保存済み'}),'未保存（自動の控えあり）');
 assert.equal(text({state:'saved',time:'20:15'}),'保存済み 20:15');assert.equal(text({state:'downloaded',time:'20:15'}),'ダウンロード済み 20:15');
 assert.equal(text({state:'loaded'}),'変更なし');
});
test('a failure is never shown as safe, and the destination is explained',()=>{
 assert.equal(saveSummary({state:'error',draft:'下書き保存済み'}).tone,'error');
 assert.equal(saveSummary({state:'unsaved',draft:'下書き保存失敗'}).tone,'error');
 assert.match(saveSummary({state:'unsaved'}).detail,/保存先を選びます/);assert.match(saveSummary({state:'saved',configured:true}).detail,/同じファイル/);
});
