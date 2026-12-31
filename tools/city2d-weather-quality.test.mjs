import {test} from 'node:test';
import assert from 'node:assert/strict';
import {weatherWorkload} from '../site/city2d-art.js';

test('default high quality preserves legacy rain and fog work exactly',()=>{
  const scenarios=[
    ['小雨',{rainDrops:36,fogLayers:0}],
    ['大雨',{rainDrops:100,fogLayers:0}],
    ['暴雨',{rainDrops:165,fogLayers:0}],
    ['浓雾',{rainDrops:0,fogLayers:8}],
    ['阴天',{rainDrops:0,fogLayers:0}],
    ['晴',{rainDrops:0,fogLayers:0}]
  ];
  for(const [sky,expected] of scenarios){
    assert.deepEqual(weatherWorkload(sky),{quality:'high',...expected},sky);
    assert.deepEqual(weatherWorkload(sky,'high'),{quality:'high',...expected},sky);
  }
  assert.deepEqual(weatherWorkload('暴雨','unrecognized'),weatherWorkload('暴雨'));
});

test('medium and low weather quality reduce only deterministic particle and fog counts',()=>{
  const scenarios=[
    ['小雨',[36,23,12]],
    ['大雨',[100,65,35]],
    ['暴雨',[165,107,57]]
  ];
  for(const [sky,[high,medium,low]] of scenarios){
    assert.deepEqual(
      [weatherWorkload(sky).rainDrops,weatherWorkload(sky,'medium').rainDrops,weatherWorkload(sky,'low').rainDrops],
      [high,medium,low],sky
    );
  }
  assert.deepEqual(
    ['high','medium','low'].map(quality=>weatherWorkload('浓雾',quality).fogLayers),
    [8,5,3]
  );
  for(const quality of ['medium','low']){
    assert.deepEqual(weatherWorkload('阴天',quality),{quality,rainDrops:0,fogLayers:0});
  }
});
